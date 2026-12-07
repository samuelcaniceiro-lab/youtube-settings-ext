# Submissão — YouTube Settings Simplifier

Status da preparação para a Chrome Web Store.

## Pacote
- [x] `manifest.json` v1.0.0 com campo `icons` (validado como JSON)
- [x] Ícones 16 / 48 / 128 gerados (engrenagem branca, fundo vermelho)
- [x] Zip pronto: `youtube-settings-ext.zip` (na pasta do projeto, arquivos na raiz)

## Assets da loja
- [x] Screenshot 1280×800: `store/screenshots/screenshot-1280x800.png`
- [x] Screenshot original de referência: `store/screenshots/origem-exemplo1.png`
- [x] Texto da ficha: `store/ficha-loja.md`

## A fazer no Developer Dashboard
- [ ] Pagar taxa única de US$ 5 (conta de desenvolvedor)
- [ ] Criar item novo e subir `youtube-settings-ext.zip`
- [ ] Colar título, descrição curta e detalhada (ver `ficha-loja.md`)
- [ ] Subir a screenshot 1280×800
- [ ] Escolher categoria (Ferramentas)
- [ ] Preencher formulário de privacidade (nenhum dado coletado)
- [ ] Declaração de negociante: **Não negociante**
- [ ] Definir visibilidade: **Não listado** primeiro
- [ ] Enviar para revisão

## Estrutura do projeto
```
youtube-settings-ext/
├── manifest.json      (código da extensão — vai no zip)
├── bridge.js
├── content.js
├── styles.css
├── icon16.png / icon48.png / icon128.png
└── store/             (NÃO vai no zip — só organização)
    ├── ficha-loja.md
    ├── CHECKLIST.md
    └── screenshots/
        ├── screenshot-1280x800.png     (usar na loja)
        └── origem-exemplo1.png         (referência)
```
