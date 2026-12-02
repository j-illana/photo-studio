using System.ComponentModel.DataAnnotations;

namespace backend.DTOs;

// Define los datos necesarios para registrar o actualizar un cliente.
public record ClientInput(
    [Required(ErrorMessage = "El nombre es obligatorio."),
    StringLength(100, ErrorMessage = "El nombre admite hasta 100 caracteres.")]
    string FullName,

    [Required(ErrorMessage = "El correo es obligatorio."),
    EmailAddress(ErrorMessage = "El correo no es válido."),
    StringLength(254, ErrorMessage = "El correo es demasiado largo.")]
    string Email,

    [Required(ErrorMessage = "El teléfono es obligatorio."),
    RegularExpression(@"\+?[0-9 ()-]{7,23}", ErrorMessage = "El teléfono no es válido."),
    Phone(ErrorMessage = "El teléfono no es válido.")]
    string Phone
);

// Define los datos necesarios para registrar una cuenta.
public record RegisterInput(
    [Required(ErrorMessage = "Los datos del cliente son obligatorios.")]
    ClientInput Client,

    [Required(ErrorMessage = "La contraseña es obligatoria."),
    StringLength(128, MinimumLength = 8, ErrorMessage = "La contraseña debe tener entre 8 y 128 caracteres.")]
    string Password,

    [Required(ErrorMessage = "La confirmación es obligatoria."),
    StringLength(128, ErrorMessage = "La confirmación es demasiado larga.")]
    string ConfirmPassword
);

// Define las credenciales necesarias para iniciar sesión.
public record LoginInput(
    [Required(ErrorMessage = "El correo es obligatorio."),
    EmailAddress(ErrorMessage = "El correo no es válido."),
    StringLength(254, ErrorMessage = "El correo es demasiado largo.")]
    string Email,

    [Required(ErrorMessage = "La contraseña es obligatoria."),
    StringLength(128, ErrorMessage = "La contraseña es demasiado larga.")]
    string Password
);