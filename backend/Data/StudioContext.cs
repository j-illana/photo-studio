using backend.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

// Contexto encargado de gestionar las entidades y la conexión con la base de datos.
public class StudioContext(
    DbContextOptions<StudioContext> options
) : IdentityDbContext<AppUser>(options)
{
    // Entidades administradas mediante Entity Framework Core.
    public DbSet<PhotoService> Services => Set<PhotoService>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Job> Jobs => Set<Job>();
    public DbSet<Gallery> Galleries => Set<Gallery>();
    public DbSet<Photo> Photos => Set<Photo>();
    public DbSet<PhotoSelection> PhotoSelections => Set<PhotoSelection>();

    // Define las restricciones y relaciones del modelo de base de datos.
    protected override void OnModelCreating(ModelBuilder builder)
    {
        // Configura las entidades y relaciones de ASP.NET Core Identity.
        base.OnModelCreating(builder);

        // Evita registrar servicios y productos con nombres duplicados.
        builder.Entity<PhotoService>()
            .HasIndex(service => service.Name)
            .IsUnique();

        builder.Entity<Product>()
            .HasIndex(product => product.Name)
            .IsUnique();

        // Impide almacenar precios negativos.
        builder.Entity<PhotoService>()
            .ToTable(table =>
                table.HasCheckConstraint("CK_Services_Price", "\"Price\" >= 0"));

        builder.Entity<Product>()
            .ToTable(table =>
                table.HasCheckConstraint("CK_Products_Price", "\"Price\" >= 0"));

        // Establece las restricciones de cantidad y precio de los trabajos.
        builder.Entity<Job>().ToTable(table =>
        {
            table.HasCheckConstraint(
                "CK_Jobs_Quantity",
                "\"Quantity\" BETWEEN 1 AND 100"
            );

            table.HasCheckConstraint(
                "CK_Jobs_TotalPrice",
                "\"TotalPrice\" >= 0"
            );
        });

        // Evita registrar más de un trabajo con el mismo identificador de solicitud.
        builder.Entity<Job>()
            .HasIndex(job => job.RequestId)
            .IsUnique();

        // Almacena el estado del trabajo como una cadena de texto.
        builder.Entity<Job>()
            .Property(job => job.Status)
            .HasConversion<string>()
            .HasMaxLength(20);

        // Establece una relación de uno a muchos entre clientes y trabajos.
        builder.Entity<Job>()
            .HasOne(job => job.Client)
            .WithMany()
            .HasForeignKey(job => job.ClientId)
            .OnDelete(DeleteBehavior.Restrict);

        // Establece una relación de uno a muchos entre servicios y trabajos.
        builder.Entity<Job>()
            .HasOne<PhotoService>()
            .WithMany()
            .HasForeignKey(job => job.ServiceId)
            .OnDelete(DeleteBehavior.Restrict);

        // Establece una relación de uno a muchos entre productos y trabajos.
        builder.Entity<Job>()
            .HasOne<Product>()
            .WithMany()
            .HasForeignKey(job => job.ProductId)
            .OnDelete(DeleteBehavior.Restrict);

        // Establece una relación de uno a uno entre trabajos y galerías.
        builder.Entity<Gallery>()
            .HasOne(gallery => gallery.Job)
            .WithOne(job => job.Gallery)
            .HasForeignKey<Gallery>(gallery => gallery.JobId);

        // Establece una relación de uno a uno entre fotografías y selecciones.
        builder.Entity<Photo>()
            .HasOne(photo => photo.Selection)
            .WithOne()
            .HasForeignKey<PhotoSelection>(selection => selection.PhotoId);
    }
}