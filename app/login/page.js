import "./login.css";

export default async function Login({ searchParams }) {
  const { error } = await searchParams;

  return (
    <div className="login">
      <div className="login-card">
        <div className="login-head">
          <img className="login-logo" src="/icon.png" alt="Logo" />
          <h1>Consolidado de Nomina</h1>
          <p>Ingresa con tu cuenta</p>
        </div>

        <form action="/api/login" method="post">
          <h2>Iniciar sesión</h2>

          <fieldset className="login-roles">
            <legend>Ingresar como</legend>
            <label>
              <input type="radio" name="rol" value="empleado" defaultChecked />
              <span>Empleado</span>
            </label>
            <label>
              <input type="radio" name="rol" value="admin" />
              <span>Administrador</span>
            </label>
          </fieldset>

          <label>
            Correo
            <input name="email" type="text" inputMode="email" autoComplete="username" autoCapitalize="none" required />
          </label>

          <label>
            Contraseña
            <input name="password" type="password" autoComplete="current-password" required />
          </label>

          {error && <p className="login-error" role="alert">Correo, contraseña o tipo de usuario incorrectos.</p>}

          <button type="submit">Entrar</button>
        </form>
      </div>
    </div>
  );
}