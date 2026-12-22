# Gito Barber

Web per portar les cites, els clients i la caixa de la barberia. És una pàgina estàtica (HTML, CSS i JavaScript, sense compilar) amb les dades a Supabase.

- `app.js`: pantalles i formularis.
- `voice.js`: entén les cites dites en veu alta. El navegador fa la transcripció.
- `store.js`: connexió amb Supabase.
- `config.js`: adreça i clau pública de Supabase. Buit, la web mostra dades d'exemple.
- `supabase/migrations/`: taules i permisos.

## Provar-la

    npx serve .
    node --test tests/*.test.js

## Qui hi pot entrar

Només qui té compte i és a la taula `members`. El registre obert està desactivat a Supabase. Per afegir algú:

1. A Supabase, Authentication > Users > Add user > Create new user, amb una contrasenya provisional.
2. A l'editor SQL: `insert into public.members (user_id, role) select id, 'propietari' from auth.users where email = 'correu@example.com';`
3. La persona entra i se la canvia a Ajustos > Canvia la contrasenya.

Els rols són `editor` i `propietari`. De moment tots dos poden fer el mateix a la web.

## Canviar de comptes

Per traspassar-la: executa la migració en un altre projecte de Supabase, copia-hi les dades i canvia `config.js`.
