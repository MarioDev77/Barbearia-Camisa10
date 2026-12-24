# Avisos de novo agendamento no celular do barbeiro

1. Banco: rode `backend/railway/migrations/008_notificacoes.sql` no SQL Editor do Supabase (se o backend inicia com `npm start`, ele aplica sozinho).
2. Gere as chaves uma única vez: `npx web-push generate-vapid-keys`.
3. No servidor do backend, crie VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e VAPID_SUBJECT (mailto:seu e-mail). Não troque as chaves depois.
4. Publique o backend e o frontend.
5. Na Vercel, crie a variável ADMIN_PATH com um nome difícil de adivinhar (ex.: c10-k7m2x9qp4) e faça um novo deploy.
   No celular do barbeiro, abra https://SEU-SITE/SEU-ADMIN_PATH (o /admin deixa de existir) e toque em "Baixar app do painel":
   - Android (Chrome): entre e toque em "Ativar notificações".
   - iPhone (iOS 16.4 ou mais novo): no Safari, Compartilhar > Adicionar à Tela de Início. Abra pelo ícone, entre e ative.
6. Deve chegar um aviso de teste na hora.
