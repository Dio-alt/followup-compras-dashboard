# Follow-up de Compras — Painel de Requisições

Projeto pessoal de portfólio: um painel web para acompanhar requisições de
compra do início à entrega, com funil por etapa, indicadores de prazo,
gráficos, busca, filtros e cadastro de novos registros.

> **Dados 100% fictícios.** Empresas, fornecedores, valores e requisições
> exibidos são exemplos criados apenas para demonstração. Nenhum dado real
> de empresa, cliente ou pessoa é usado neste projeto.

## Funcionalidades

- **Indicadores principais:** total de requisições, em andamento, prazos
  vencidos, prazos vencendo em até 3 dias, valor total em andamento e
  entregas concluídas.
- **Funil por etapa:** aberta → em aprovação → pedido emitido → entregue,
  com contadores, barras proporcionais e percentual do total. Clicar em uma
  etapa filtra a tabela; clicar de novo limpa o filtro. Requisições
  canceladas são contabilizadas à parte, fora do funil.
- **Indicadores de atraso:** cada requisição ativa é classificada como
  *vencida* (com os dias de atraso), *vencendo* (hoje, amanhã ou em até
  3 dias) ou *no prazo*, com selos coloridos na tabela.
- **Gráficos em canvas:** barras de requisições por etapa e rosca de status
  de prazo, desenhados sem biblioteca externa, com legendas e tratamento
  para lista vazia.
- **Tabela de requisições:** busca textual sem diferenciar acentos
  ("aprovacao" encontra "Em aprovação"), filtro por etapa, filtro por
  status de prazo, ordenação por urgência e estado vazio explicativo.
- **Ações por registro:** avançar etapa, cancelar e excluir, respeitando
  as etapas finais (entregue/cancelada não avançam nem cancelam).
- **Formulário de nova requisição fictícia:** validação por campo com
  mensagens em português, destaque do campo inválido e foco automático no
  primeiro erro.
- **Persistência local:** as alterações ficam salvas no `localStorage` do
  navegador e o botão **Restaurar exemplos** volta à base fictícia inicial.

## Tecnologias

- HTML5 semântico
- CSS3 com variáveis, componentes e layout responsivo (sem framework)
- JavaScript puro em módulos ES (`type="module"`), sem dependências
- Canvas 2D para os gráficos
- `localStorage` para persistência
- Testes com o runner nativo do Node.js (`node:test`)

## Estrutura do projeto

```
followup-compras-dashboard/
├── index.html              # Estrutura e conteúdo da página
├── style.css               # Design system e componentes
├── app.js                  # Ponto de entrada: eventos e orquestração
├── js/
│   ├── dados.js            # Etapas, status de prazo e base fictícia
│   ├── estado.js           # Regras de negócio e persistência
│   ├── render.js           # HTML gerado e gráficos em canvas
│   └── utils.js            # Formatação, datas e utilidades puras
└── tests/
    └── dashboard.test.mjs  # Testes automatizados (Node)
```

## Como usar

Como o JavaScript usa módulos ES, a página deve ser servida por HTTP
(abrir o arquivo direto no navegador pode bloquear os módulos). Na pasta
do projeto, rode um servidor local simples:

```bash
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000` no navegador. Qualquer hospedagem
estática (como o GitHub Pages) também funciona, sem etapa de build.

Para rodar os testes (requer Node.js 18 ou superior):

```bash
node --test tests/dashboard.test.mjs
```

## Decisões técnicas

- **Separação em módulos com responsabilidades claras.** `dados` define o
  domínio, `estado` concentra as regras, `render` transforma estado em
  interface e `app` apenas liga eventos. Nenhum módulo de regra acessa o
  DOM, o que mantém a lógica testável isoladamente.
- **Funções puras e imutabilidade.** Filtros, indicadores e transições de
  etapa recebem dados e devolvem novos dados, sem alterar a lista
  original. Isso evita efeitos colaterais e simplifica os testes.
- **Datas ISO locais e exemplos relativos a hoje.** Prazos são comparados
  por dia corrido no formato `AAAA-MM-DD`, sem deslocamento de fuso. A
  base de exemplos é gerada com deslocamentos relativos à data atual,
  então os indicadores de vencido/vencendo fazem sentido em qualquer dia.
- **Persistência defensiva.** A chave do `localStorage` é versionada
  (`followup-compras-dashboard:v1`), o conteúdo salvo é validado e
  sanitizado ao carregar (registros inválidos ou duplicados são
  descartados), dado corrompido volta para os exemplos e uma lista vazia
  salva é respeitada — excluir tudo não faz os exemplos reaparecerem.
- **Gráficos sem biblioteca.** Os dois gráficos são desenhados em canvas
  com ajuste para telas de alta densidade (`devicePixelRatio`) e redesenho
  ao redimensionar a janela, mantendo o projeto sem dependências.
- **Segurança na renderização.** Todo texto digitado no formulário é
  escapado antes de entrar no HTML gerado, evitando quebra de layout e
  injeção de marcação.
- **Acessibilidade.** HTML semântico, link para pular ao conteúdo, rótulos
  associados aos campos, `aria-pressed` no funil, `aria-invalid` na
  validação, regiões `aria-live` para contagem e mensagens, foco visível
  e contraste adequado nos selos de status.
- **CSS com variáveis e componentes.** Cores, raios e sombras ficam em
  variáveis no `:root`; indicadores, funil, tabela, formulário e botões
  são componentes reutilizáveis, com breakpoints para tablet e celular.

## Limitações e possíveis evoluções

- Os dados vivem apenas no navegador de quem acessa; uma versão real
  usaria uma API com autenticação e banco de dados.
- Exportação para CSV, histórico de movimentações por requisição e
  notificações de prazo são evoluções naturais do painel.

## Autor

Diogo Coelho — projeto pessoal de portfólio, criado para demonstrar
organização de código, regras de negócio e construção de interface com
HTML, CSS e JavaScript puro.
