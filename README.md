# Pingo 💧

Pingo é uma gotinha de tinta com um broto na cabeça que mora num painel ao lado do chat do Claude Code. Ele reage ao que o Claude está fazendo, mostra em que pé está o seu projeto e quanto ainda resta do seu uso de tokens.

<p align="center"><img src="docs/preview.png" alt="O painel do Pingo no tema claro e no escuro: o mascote, as tarefas em segundo plano, o uso de tokens, o cartão do projeto e o resumo da sessão" width="640"></p>

## O que ele faz

| Quando o Claude está… | O Pingo… |
| --- | --- |
| pensando | olha para cima, com um balão de pensamento |
| lendo arquivos (Read, Grep, Glob) | põe óculos e lê um livro |
| pesquisando na web (WebSearch, WebFetch) | passeia uma lupa, com um globo girando |
| escrevendo (Edit, Write ou a resposta) | rabisca num papel |
| chamando um subagente | acena e manda um mini-Pingo ajudar |
| rodando testes, build ou linter | confere uma prancheta ao lado de um frasco borbulhando 🧪 |
| rodando comandos ou outras ferramentas | saltita ao lado de engrenagens |
| esperando você (permissão, pergunta, plano) | acena com um balão de **!**: "Ei, preciso de você!" 👋 |
| fazendo um commit, um push ou abrindo um PR | faz festa, com chapéu e confete 🎉 |
| terminando, ou com os testes passando | pula de braços para cima, com brilhos ("Os testes passaram! ✅ 12 testes ok") |
| com erro, ou com testes falhando | fica preocupado, com uma gota de suor ("2 testes falharam. 😟") |
| com os tokens acabando | fica cansado, com a bateria piscando |
| parado | respira e pisca; depois de 2 minutos, cochila (mas não enquanto há tarefas rodando ou enquanto espera você) |

Ele também cumprimenta pelo horário ao abrir ("Bom dia!", "Boa tarde!", "Boa noite!"), varia um pouco as falas e comemora marcos da sessão com um aviso rápido ("📚 100 arquivos lidos nesta sessão!").

## Chapéus

<p align="center"><img src="docs/chapeus.png" alt="O Pingo com cada chapéu: gorro de Papai Noel, cartola, chapéu de bruxa, chapéu de palha, gorro de lã, boné, coroa, laço e touca de dormir" width="640"></p>

Nas datas festivas, o Pingo se veste sozinho:

| Quando | Chapéu |
| --- | --- |
| 1º a 26 de dezembro | gorro de Papai Noel 🎅 |
| 31 de dezembro e 1º de janeiro | cartola 🎩 |
| 29 a 31 de outubro | chapéu de bruxa 🧙 |
| junho inteiro (festa junina) | chapéu de palha 🌽 |

Quando cochila, ele põe a touca de dormir 🌙, e na festa de um commit troca o chapéu pelo de festa.

Para escolher um chapéu, use `/pingo chapéu <nome>`: `noel`, `cartola`, `bruxa`, `palha`, `gorro`, `bone`, `coroa`, `laco` ou `touca` (com ou sem acento). A escolha fica guardada para as próximas sessões. `/pingo chapéu auto` volta aos chapéus das datas, `/pingo chapéu nenhum` deixa o Pingo sem chapéu (nem a touca de dormir) e `/pingo chapéu` sozinho mostra o que ele está usando e as opções.

## O painel, de cima para baixo

**O Pingo e o balão de fala** dizem o que está acontecendo agora, em português simples.

O painel diz cada coisa uma vez só, e só o que ajuda a decidir o próximo passo: um número que ainda está em zero não ocupa espaço.

**Alertas** (só quando algo está acabando):

- **contexto** com 80% ou mais de uso: avisa que a conversa está quase cheia e mostra o botão **Compactar a conversa**, que escreve `/compact` no campo de mensagem;
- **limite de 5 horas** ou **semanal** com 90% ou mais de uso: diz quanto resta e quando renova.

Cada alerta aparece uma vez como aviso rápido e, no fim da resposta, no balão do Pingo. Ele só volta a avisar quando o uso cair e subir de novo (ou quando a janela do limite renovar).

**Em segundo plano**: comandos, subagentes e monitores que estão rodando, cada um com há quanto tempo começou. Quando terminam, saem da lista e entram na contagem de concluídas (ou de falhas). No fim de cada resposta, o Pingo confere a lista com o que o Claude Code diz que ainda está rodando, e o que já acabou sai mesmo que o aviso de término não tenha chegado. Os comandos e monitores que um subagente deixou rodando saem junto com ele (o próprio Claude Code os encerra). Se algo ficar preso na lista, `/pingo limpar` a esvazia, mantendo as contagens. Enquanto houver tarefas rodando, mini-Pingos ficam ao lado dele. Cada subagente em execução aparece como um mini-Pingo com o nome da tarefa e o que ele está fazendo naquele momento ("lendo pane.tsx", "pesquisando…"), tanto no app quanto no terminal. O cartão só aparece depois que alguma tarefa começa.

**Uso de tokens**, uma barra para cada medida, com o que ainda resta:

- **Contexto**: quanto da conversa atual ainda cabe na janela do modelo ("100k de 200k usados").
- **Limite de 5 horas** e **limite semanal**: quanto resta do seu plano e quando renova (só em assinaturas do Claude).

**Projeto** (quando a pasta é um repositório git):

- a branch atual;
- quantas linhas foram somadas (verde) e removidas (vermelho), e em quantos arquivos: na branch inteira, comparada com a principal, ou só o que ainda não tem commit, quando você está na principal;
- se ainda há arquivos sem commit;
- como a branch está em relação ao remoto: commits **para enviar (↑)** e **novos no remoto (↓)**, desde o último fetch, ou se ela ainda não foi enviada;
- uma **dica 💡** do próximo passo, só quando há motivo: fazer um commit quando há muita coisa acumulada (500 linhas ou mais), criar uma branch quando você está mexendo direto na principal, atualizar quando o remoto tem novidades, fazer o push quando há commits parados, abrir um PR quando está tudo enviado.

Junto da dica vem um botão (**Pedir um commit**, **Pedir um PR**, **Pedir uma branch nova**, **Pedir um push** ou **Pedir para atualizar**). Ele só escreve o pedido no campo de mensagem: nada acontece até você revisar e enviar.

**Sessão** (no app, depois da primeira resposta): há quanto tempo a sessão está aberta e o que ela já fez: arquivos lidos e escritos, buscas na web, commits, pushes, PRs e testes (os dos subagentes também contam). Só aparece o que já aconteceu. O resumo completo, em texto, sai com `/pingo resumo`.

No terminal o painel é o mesmo, em texto e mais enxuto: cada medida de uso ocupa uma linha (o nome, a barra, o que resta e quando renova), e o resumo da sessão fica no `/pingo resumo`.

## Status line

Um resumo fica fixo embaixo do campo de mensagem:

```
💧 ⎇ claude/novo-painel +2,4k −34 ↑2 · contexto 50% livre · 5h 70% disp. (renova em 2h10) · ⏳ 2 em segundo plano
```

O painel abre sozinho ao iniciar a sessão e quando o app se reconecta. Para abri-lo a qualquer momento, use `/pingo`; `/pingo resumo` mostra o resumo da sessão, `/pingo chapéu` troca o chapéu dele e `/pingo limpar` esvazia a lista de segundo plano. No terminal, o Pingo aparece em texto, com a janela em tela cheia e larga (110 colunas ou mais). Se outra aba cobrir o painel (por exemplo, a do `/diff`), o Pingo continua lá, como uma aba atrás: `/pingo` o traz de volta para a frente (Esc devolve o teclado ao campo de mensagem), e `/diff` de novo fecha a aba das alterações.

## Instalação

Este repositório é privado: para instalar, o GitHub precisa estar configurado no computador (por exemplo, com `gh auth login`).

No prompt de uma sessão do Claude Code no terminal:

```
/plugin install pingo --marketplace mauromms/pingo
```

Responda `y` para adicionar o marketplace e escolha o escopo (usuário, para ter o Pingo em todos os projetos).

Ou, de um shell:

```bash
claude plugin install pingo --marketplace mauromms/pingo
```

## Desenvolvimento

```bash
claude plugin validate .
```

```bash
claude plugin test .
```

## Licença

MIT

### Onde fica cada coisa

| Arquivo | O que faz |
| --- | --- |
| `hooks/register.tsx` | os eventos da sessão: liga tudo e guarda o estado |
| `hooks/pane.tsx` | desenha o painel (cartões no app, texto no terminal) |
| `hooks/scene.ts` | os humores do Pingo e as falas dele |
| `hooks/mascot.ts` | o desenho do Pingo em cada humor |
| `hooks/outfit.ts` | os chapéus: o desenho, as datas festivas e o `/pingo chapéu` |
| `hooks/checks.ts` | reconhece testes, builds e linters e lê o resultado |
| `hooks/alerts.ts` | os alertas de contexto e de limites |
| `hooks/project.ts` | o cartão Projeto: git, remoto, dicas e comemorações |
| `hooks/helpers.ts` | o cartão das tarefas em segundo plano |
| `hooks/usage.ts` | o cartão de uso de tokens |
| `hooks/summary.ts` | o cartão Sessão, o `/pingo resumo` e os marcos |
