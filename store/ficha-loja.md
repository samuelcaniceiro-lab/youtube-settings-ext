# Ficha da Chrome Web Store — YouTube Settings Simplifier

Texto pronto pra colar nos campos do Developer Dashboard.

---

## Nome (máx. 75 caracteres)

```
YouTube Settings Simplifier
```

## Descrição curta / Summary (máx. 132 caracteres)

```
Qualidade e velocidade do player do YouTube sempre visíveis, num menu único, sem ficar caçando em submenus.
```

## Categoria sugerida

Ferramentas (Tools) — alternativa: Acessibilidade

## Idioma padrão

Português (Brasil)

---

## Descrição detalhada (máx. 16.000 caracteres)

```
O YouTube Settings Simplifier reorganiza o menu de configurações do player do
YouTube para deixar o que você mais usa sempre à mão.

Em vez de abrir a engrenagem, entrar em "Qualidade", escolher, e repetir tudo
de novo para mudar a velocidade, esta extensão mostra as duas colunas —
QUALIDADE e VELOCIDADE — lado a lado, num clique só.

RECURSOS
• Todas as resoluções (de 144p a 2160p/4K) visíveis de uma vez.
• Todas as velocidades (0.25× a 2×) na mesma tela.
• A opção ativa fica destacada, então você sempre sabe onde está.
• Funciona direto no player, sem abrir abas nem configurações separadas.

PRIVACIDADE
A extensão NÃO coleta nenhum dado, não pede permissões especiais e não se
comunica com nenhum servidor externo. Ela apenas ajusta a interface do player
dentro das páginas do youtube.com, no seu próprio navegador.

Leve, simples e direto ao ponto.
```

---

## Declaração de privacidade / uso de dados (formulário do dashboard)

- Coleta de dados do usuário: **Nenhuma**
- A extensão não usa `permissions`, MAS o `content_scripts.matches`
  (`*://*.youtube.com/*`) conta como **permissão de host** — o Google exige
  justificativa mesmo assim.
- Uso único: apenas modifica a UI do player em `*.youtube.com`.

### Justificativa de Permissão do host (colar no dashboard)
```
A extensão atua exclusivamente nas páginas do youtube.com. Sua única função é
reorganizar o menu de configurações do player de vídeo do YouTube, exibindo as
opções de QUALIDADE e VELOCIDADE lado a lado, num único menu. Para isso, os
content scripts precisam ser injetados nas páginas do youtube.com (padrão
*://*.youtube.com/*) a fim de ler os níveis de qualidade e o estado atual do
player e ajustar a interface via DOM/CSS. O acesso ao host é o mínimo
necessário: limita-se ao domínio youtube.com, onde o recurso funciona. A
extensão não acessa nenhum outro site, não coleta nem transmite dados e não
faz requisições a servidores externos.
```

### Código remoto
**Não** — todo o JS está no pacote; sem `eval`, sem `<script>` externo, sem
chamadas de rede. (O `fetch()` no content.js é uma função local, não o fetch de rede.)
- Não é necessário URL de política de privacidade (nenhum dado coletado),
  mas se o campo for obrigatório, uma frase declarando "esta extensão não
  coleta dados" hospedada em qualquer página sua serve.

## Declaração de negociante (EEE)

- **Não negociante** — extensão gratuita, sem monetização, publicada como
  pessoa física. (Evita expor endereço/telefone na loja.)

## Visibilidade recomendada

1. Publicar primeiro como **Não listado (Unlisted)**.
2. Testar o link de instalação no seu próprio Chrome.
3. Depois mudar para **Público** se quiser.
