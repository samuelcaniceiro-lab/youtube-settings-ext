# YouTube Settings Simplifier

Extensão do Chrome que deixa qualidade, velocidade, legendas e faixa de áudio do YouTube a **1 clique**, em vídeos longos e Shorts.

## O que faz

- **Painel no 1º clique da engrenagem** (e do ⋮ nos Shorts): qualidade, velocidade, legendas, faixa de áudio, repetir vídeo e resetar. O que aparece e a ordem são configuráveis; "Mais opções" abre o menu original do YouTube.
- **Legendas**: lista só os idiomas escolhidos (padrão: Português > Inglês), tradução automática quando falta o 1º idioma e **Redefinir** (estilo e posição padrão).
- **Legenda centralizada no rodapé**, inclusive a legenda automática (que o YouTube desloca para a esquerda).
- **Faixa de áudio**: lista só as faixas da prioridade (padrão: original > Português > Inglês) e escolhe sozinha a preferida ao abrir o vídeo, evitando a dublagem automática.
- **Indicador de velocidade** sobre o vídeo, quase invisível: clique direito alterna entre as velocidades do ciclo (padrão 1x · 1.5x · 2x). Lado, altura, tamanho, invisibilidade e ciclo configuráveis.

## Instalação

1. Baixe o `youtube-settings-ext.zip` da última versão em **Releases**.
2. Extraia numa pasta fixa (o Chrome usa a pasta diretamente; não apague).
3. Abra `chrome://extensions`, ligue o **Modo do desenvolvedor** e clique em **Carregar sem compactação**, escolhendo a pasta extraída.

**Configurações:** clique no ícone da extensão (ou clique direito no ícone → Opções).

## Atualizar

Baixe o zip da versão nova, substitua os arquivos na mesma pasta e clique em ↻ na extensão em `chrome://extensions`. As configurações são mantidas.

## Estrutura

| Arquivo | Função |
|---|---|
| `manifest.json` | Manifesto (MV3) |
| `content.js` | Painel e interceptação da engrenagem / ⋮ |
| `bridge.js` | Ponte com a API do player (mundo da página): qualidade, legendas, áudio |
| `speed-badge.js` | Indicador de velocidade |
| `settings.js` | Configurações padrão e leitura/gravação (`chrome.storage.sync`) |
| `options.html/.js/.css` | Página de configurações |
| `background.js` | Clique no ícone abre as configurações |
| `store/` | Materiais da Chrome Web Store (não vão no zip) |
