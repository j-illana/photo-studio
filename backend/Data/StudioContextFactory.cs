using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace backend.Data;

// Permite crear el contexto de la base de datos sin iniciar la API.
public class StudioContextFactory : IDesignTimeDbContextFactory<StudioContext>
{
    // Crea el contexto utilizado por las herramientas de Entity Framework Core.
    public StudioContext CreateDbContext(string[] args)
    {
        // Recupera la configuración desde User Secrets y las variables de entorno.
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<StudioContextFactory>()
            .AddEnvironmentVariables()
            .Build();

        // Configura la conexión a PostgreSQL mediante Npgsql.
        return new StudioContext(
            new DbContextOptionsBuilder<StudioContext>()
                .UseNpgsql(configuration.GetConnectionString("DefaultConnection"))
                .Options
        );
    }
}