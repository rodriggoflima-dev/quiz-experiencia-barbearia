# Retorno de clientes

Cópia do app publicado em https://retornoclientes.netlify.app (baixada em 17/12/2026).

- `index.html` — página do app (estilos embutidos)
- `app.js` — lógica do app
- `supabase.js` — biblioteca cliente do Supabase
- `manifest.json` e ícones — instalação na tela inicial (PWA)

Observação: o `index.html` aponta para fontes em `fonts/` (Archivo e Inter), mas
esses arquivos não existem no site publicado (dão erro 404), então hoje o app usa
as fontes do sistema.
