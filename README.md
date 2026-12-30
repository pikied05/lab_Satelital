# Laboratorio Satelital

Página de Laboratorio Satelital: laboratorio de risografía e impresión de stickers en Puebla, México.

**Sitio:** https://pikied05.github.io/lab_Satelital/  
**Panel de administración:** https://pikied05.github.io/lab_Satelital/admin

## Qué incluye

- Sitio público: imprenta, talleres, proyectos, tienda y contacto.
- Formulario de pedidos que se guarda en Supabase.
- Panel privado:
  - **Pedidos:** estado, precio, notas, fecha de entrega y botón de WhatsApp.
  - **Inventario:** existencias y cuándo y cuánto comprar.
  - **Freelance:** proyectos aparte del laboratorio, con etapas, entregas, pagos, tareas y mantenimientos recurrentes.
  - **Tienda:** productos y abrir o cerrar la tienda.
- Alertas por correo: pedido nuevo y resumen diario (requiere configurarlas).

## Tecnología

React, TypeScript, Vite, Tailwind CSS, React Router, Supabase y GitHub Pages.

## Correr en tu computadora

Necesitas Node.js 20 o más reciente.

1. Instala las dependencias:

   ```
   npm install
   ```

2. Crea un archivo `.env.local` en la raíz del proyecto (no se sube a GitHub):

   ```
   VITE_SUPABASE_URL=tu_project_url
   VITE_SUPABASE_ANON_KEY=tu_llave_publishable_o_anon
   ```

3. Arranca el servidor:

   ```
   npm run dev
   ```

4. Abre la dirección que muestra la terminal (termina en `/lab_Satelital/`).

Ojo: en local usas la misma base de datos que la página publicada.

## Publicar

Cada cambio en `main` se publica solo con GitHub Actions. Las dos variables de Supabase van en
Settings > Secrets and variables > Actions > Variables.

## Estructura

| Ruta | Contenido |
|---|---|
| `src/app/components` | Páginas y paneles |
| `src/app/data/siteContent.ts` | Textos, correo, redes y horario |
| `src/lib/supabase.ts` | Conexión y estados de pedido |
| `supabase/schema.sql` | Tablas y permisos |
| `supabase/functions/avisos` | Correos de alerta |

La configuración inicial de Supabase y las alertas está en [CONFIGURAR.md](CONFIGURAR.md).

Créditos de terceros en [ATTRIBUTIONS.md](ATTRIBUTIONS.md).
