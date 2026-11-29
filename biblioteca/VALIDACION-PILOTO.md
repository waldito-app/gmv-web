# Validación de acceso privado — piloto Los 5 puntos ciegos

Fecha: 2026-11-29. Rama biblioteca-mvp. No ejecutar contra producción.
Arquitectura observada: index.html usa Supabase Auth OTP y RPC gmv_catalog/gmv_my_books; reader.js usa private-pages.js, RPC gmv_page_manifest y descarga autenticada de gmv-private-pages/<uuid>/<ordinal>.webp. El cliente no sustituye las políticas RLS.

## Puerta de aceptación
Usar un entorno de pruebas ya autorizado, dos cuentas A/B y un libro privado de prueba además del piloto gratuito publicado. No crear infraestructura facturable.
| Caso | Resultado requerido |
|---|---|
| Sin sesión: catálogo | Solo metadatos públicos autorizados |
| Sin sesión: manifest y descarga directa | Ninguna página ni metadato privado |
| A registrada: piloto publicado gratuito | Manifest y páginas permitidos |
| B registrada sin permiso: libro privado | Manifest y descarga directa denegados |
| A con permiso privado | Solo páginas del libro autorizado |
| Revocar permiso A | Nueva descarga y manifest denegados |
| Libro despublicado | Nuevas lecturas denegadas según política editorial |
| Cerrar sesión durante descarga | No aparece imagen tardía; URLs locales revocadas |
| Cambiar de cuenta durante lectura | Lector anterior cerrado |
| Solicitar PDF original o listar bucket | No acceso al original ni listado de objetos ajenos |
| Página inexistente o ordinal inválido | Sin contenido |
| Móvil y escritorio | Portada individual, pliegos interiores, contraportada individual |
| Fallo de red | Reintento sin reiniciar sesión |

Registrar fecha, commit, entorno, resultado y evidencia sin tokens ni datos personales. No considerar aprobado por mera inspección de JavaScript. Comprobar también políticas de storage.objects y funciones SECURITY DEFINER, permisos EXECUTE y search_path. El marcado visual y la revocación no impiden capturas ni recuperan copias previamente descargadas.

## Bloqueo de publicación
Faltan evidencias de ejecución con Supabase configurado y PDF definitivo convertido. No desplegar hasta aprobar los casos críticos. Los pagos no condicionan el piloto gratuito; no activar cobros ni recargas.
