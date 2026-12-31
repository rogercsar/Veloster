# VELOSTER — Urban Arcade Street Racing 3D

Jogo de corrida urbana arcade em 3D (estilo *Need for Speed*), ponto a ponto, sem voltas e sem bloqueios físicos de pista — com direcionais holográficos na rua e GPS em tempo real.

## Stack
- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS + Zustand
- **Engine 3D:** Three.js (`@react-three/fiber` + `@react-three/drei`) + física arcade customizada
- **Backend / Persistência:** Supabase (PostgreSQL + Auth + RLS) com fallback automático em `localStorage`
- **Deploy / Desktop:** Pronto para Netlify (`netlify.toml`) e compatível com Tauri (`base: './'`, assets relativos)

## Comandos
```bash
npm install          # Instalar dependências
npm run dev          # Iniciar servidor local (Vite)
npm run build        # Typecheck + build de produção
npm run sync-assets  # Sincronizar modelos .glb das pastas locais (use --all-cities para todas as 16 cidades)
```

## Controles
- **W / S** ou **↑ / ↓**: Acelerar / Frear / Ré
- **A / D** ou **← / →**: Direção
- **Espaço**: Drift (recarrega Nitro mais rápido)
- **Shift**: Nitro / Turbo (FOV dinâmico + chamas)
- **C**: Alternar câmera (`chase` / `far` / `hood`)
- **R**: Reposicionar no último checkpoint

## Supabase (Opcional)
1. Execute o SQL em `supabase/schema.sql` no SQL Editor do seu projeto Supabase.
2. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Sem essas variáveis, o ranking e as configurações funcionam normalmente via `localStorage`.
