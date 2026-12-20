# Favoreto's Birthday — Convite Digital (30/01/2027)

## 1. Subir imagens na pasta `assets/`
Salve as 3 imagens oficiais exatamente com estes nomes:
- `assets/ilustracoes-1.png` (prancha 1 de ilustrações)
- `assets/convite-original.png` (arte principal do convite)
- `assets/ilustracoes-2.png` (prancha 2 de ilustrações)

## 2. Configurar Supabase + Resend (RSVP e E-mail)
1. Crie um projeto gratuito no Supabase e execute `supabase/schema.sql` no **SQL Editor**.
2. Em **Authentication -> Users**, crie o usuário e senha das anfitriãs (para acessar `admin.html`).
3. Em **Project Settings -> API**, copie a `Project URL` e a `anon public key` e cole em `config.js`.
4. Crie uma conta no Resend (`resend.com`) usando `isafavoreto1@gmail.com` e gere uma API Key.
5. Pelo Supabase CLI, configure os segredos e publique a função:
   ```bash
   supabase login
   supabase link --project-ref SEU_PROJECT_REF
   supabase secrets set RESEND_API_KEY=re_sua_chave ADMIN_NOTIFY_EMAIL=isafavoreto1@gmail.com
   supabase functions deploy submit-rsvp --no-verify-jwt