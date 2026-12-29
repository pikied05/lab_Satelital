# Activar pedidos, inventario, tienda, dashboard y alertas

Hazlo ANTES de publicar estos cambios; sin esto el formulario muestra un error.

## 1. Supabase
1. Crea un proyecto en supabase.com.
2. SQL Editor: pega y ejecuta `supabase/schema.sql`.
3. Authentication > Users: crea el usuario lab.satelital@gmail.com con una contraseña nueva.
4. Authentication > Sign In / Providers: desactiva "Allow new users to sign up".

## 2. GitHub
Repo > Settings > Secrets and variables > Actions > Variables:
- `VITE_SUPABASE_URL`: la URL del proyecto
- `VITE_SUPABASE_ANON_KEY`: la llave anon/publishable (nunca la service_role)

## 3. Alertas al correo
1. Crea una cuenta en resend.com CON lab.satelital@gmail.com y genera una API key.
2. Supabase > Edge Functions > Secrets: `RESEND_API_KEY` y `AVISOS_SECRETO` (una frase larga inventada).
3. Publica la función: `supabase functions deploy avisos --no-verify-jwt`
4. Database > Webhooks: tabla `pedidos`, evento INSERT, POST a la función `avisos`,
   con el header `x-secreto` igual a tu AVISOS_SECRETO.

## 4. Resumen diario (10:00 hora del centro de México)
Activa las extensiones pg_cron y pg_net, y ejecuta cambiando los dos valores en mayúsculas:

```sql
select cron.schedule('resumen-diario', '0 16 * * 1-5', $$
  select net.http_post(
    url := 'https://TU_PROYECTO.supabase.co/functions/v1/avisos',
    headers := '{"Content-Type":"application/json","x-secreto":"TU_SECRETO"}'::jsonb,
    body := '{"type":"RESUMEN"}'::jsonb
  );
$$);
```
