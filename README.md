# Tekó Biotech · Monitoramento de lavouras

O Tekó armazena leituras de pontos de monitoramento e permite consultá-las em um painel web e no bot Phytosense. O backend FastAPI grava em SQLite as leituras, os cadastros da lavoura e os alertas que o bot pode enviar. O painel React usa a mesma API para exibir a última leitura de cada canal, o histórico e os alertas.

## Subir a aplicação

Com o Docker em execução e o Docker Compose 2.24 ou superior, rode na raiz do repositório.

```bash
docker compose up --build -d --wait
docker compose exec backend python -m app.manage seed-demo
```

O primeiro comando sobe a API e o painel. O segundo cadastra os pontos de demonstração e a área `area-demo` no SQLite.

- Abra a aba **Início** para conferir o painel. [Painel](http://localhost:8080)
- Confira se a API retorna `status: ok` e `database: ok`. [Rota de saúde](http://localhost:8080/health)
- Consulte as rotas disponíveis. [Documentação interativa da API](http://localhost:8080/docs)

O painel passa as chamadas à API pelo mesmo endereço. Se o navegador tiver uma conexão antiga salva, abra **Configurações**, ajuste o **Endereço da API** para `http://localhost:8080` e clique em **Salvar conexão**.

Para abrir no celular, configure `TEKO_BIND_ADDRESS=0.0.0.0` no `.env` da raiz, execute `docker compose up -d --wait` e use `http://IP_DO_NOTEBOOK:8080` em um celular na mesma rede. Use esse endereço também no campo **Endereço da API** caso precise corrigir a conexão. Para usar outra porta, defina `TEKO_PORT` no mesmo arquivo.

## Testar o painel e o cadastro

### Gráficos com dados fictícios

1. Abra **Configurações → Demonstração** ou acesse o [link direto da demonstração](http://localhost:8080/?mode=demo).
2. Selecione um cartão para ver o gráfico de umidade do solo, temperatura do ar, umidade relativa do ar ou detecção de chuva. O gráfico da chuva alterna entre **Sem chuva** e **Chuva detectada**.
3. Abra **Histórico** para filtrar as leituras e exportar o CSV do período escolhido. Em **Alertas**, selecione um exemplo para abrir o histórico do sensor.

Esses dados são gerados no navegador. Para gravar leituras fictícias no SQLite, use a simulação integrada.

### Cadastro persistente da lavoura

Emita a credencial de edição para a primeira configuração. Guarde o valor exibido. Uma nova emissão invalida a credencial anterior.

```bash
docker compose exec backend python -m app.manage issue-area-token
```

1. Abra **Configurações → Dados da API** e volte ao painel.
2. Abra **Minha lavoura**, selecione `area-demo` e preencha nome, cultura, solo e irrigação. Informe a credencial e clique em **Salvar e voltar ao painel**.
3. Recarregue a página ou abra o painel em outro navegador conectado à mesma API. Em **Minha lavoura**, confira se os campos continuam preenchidos.

## Testar leituras e alertas pela API

Defina `SIMULATOR_ENABLED=true` em `backend/.env` e recrie o backend. Prepare o ponto do simulador e emita sua credencial na primeira configuração.

```bash
docker compose up -d --wait --force-recreate backend
docker compose exec backend python -m app.manage prepare-simulator
docker compose exec backend python -m app.manage issue-token gateway-simulator
```

1. No painel, abra **Configurações → Abrir simulação integrada** e cole a credencial de `gateway-simulator`.
2. Clique em **Enviar valores de alerta** e depois em **Ver leituras e alertas no painel**. Confira as amostras 20, 21 e 22 no ponto **Simulação integrada** e a ocorrência ativa na aba **Alertas**.
3. Reabra a simulação, informe a credencial e clique em **Enviar recuperação**. As amostras 36, 37 e 38 devem mudar a ocorrência para resolvida. Se o bot estiver configurado, confira também os dois avisos no chat. [Roteiro detalhado da simulação](docs/SIMULACAO-INTEGRADA.md)

O simulador integrado usa um canal de sinal fictício. Para cadastrar na API os quatro canais exibidos no modo Demonstração, rode `docker compose exec backend python -m app.manage seed-sensor-demo`. O ponto **ESP32 · Sensores da apresentação** aparece em **Dados da API** e passa a mostrar valores quando recebe leituras pela API.

## Testar o bot no Telegram

Na primeira configuração, obtenha o `TELEGRAM_TOKEN` no BotFather e emita a credencial interna no banco do Compose. Reutilize a credencial interna se o bot já estiver configurado para esse banco.

```bash
docker compose exec backend python -m app.manage issue-bot-token
```

Copie o valor emitido para `BOT_SERVICE_TOKEN` em `bot/.env` e preencha `TELEGRAM_TOKEN` no mesmo arquivo. Em `backend/.env`, informe o ID do chat em `AUTHORIZED_TELEGRAM_CHAT_ID` e o endereço do painel em `DASHBOARD_URL`. Para abrir o painel pelo Telegram no celular, use `http://IP_DO_NOTEBOOK:8080` com o acesso pela rede local habilitado.

Encerre outras instâncias do bot que usem o mesmo token e suba o perfil do Telegram.

```bash
docker compose --profile telegram up --build -d --wait
```

Se precisar descobrir o ID do chat, envie `/start` ao bot antes de preencher `AUTHORIZED_TELEGRAM_CHAT_ID`. Depois de salvar o valor, aplique a configuração com `docker compose up -d --wait --force-recreate backend`.

| No chat autorizado | O que conferir |
| --- | --- |
| `/status` | Últimas leituras por ponto, incluindo as amostras da simulação integrada. |
| `/lavoura` | Nome, cultura, solo e irrigação salvos em **Minha lavoura**. |
| `/sensores` | Pontos de monitoramento cadastrados. |
| `/alertas` | Ocorrências ativas. |
| `/painel` | Link para o painel em **Dados da API**. |

Para testar a entrega de avisos, faça o envio de alerta e de recuperação pelo simulador com o bot em execução. [Guia do Phytosense](bot/README.md)

## Testar com as ESP32

O nó sensor lê temperatura e umidade do ar pelo DHT11 e o estado seco ou úmido do solo pela saída digital da sonda. Ele envia as amostras ao gateway por ESP-NOW. O gateway grava as pendências em LittleFS e as encaminha à API pela rede local.

1. Habilite o acesso pela rede local e cadastre o ponto físico com `docker compose exec backend python -m app.manage seed-mvp-hardware`.
2. Emita a credencial do gateway na primeira configuração com `docker compose exec backend python -m app.manage issue-token gateway-mvp-01`.
3. Configure o gateway com `http://IP_DO_NOTEBOOK:8080/api/v1/readings`, ajuste o nó e grave as duas placas. [Pinagem, montagem e gravação](firmware/README.md)
4. Em **Dados da API**, selecione **ESP32 · Ponto de monitoramento MVP**. Confira as últimas leituras no painel ou em `/api/v1/devices/node-mvp-01/latest`. O firmware atual envia as leituras com horário de coleta desconhecido. Elas aparecem na tabela de histórico, e o gráfico temporal exige horário sincronizado.

## Acompanhar e parar os serviços

```bash
docker compose ps
docker compose logs -f frontend backend
docker compose --profile telegram logs -f bot
docker compose --profile telegram down
```

Use os logs do bot quando o perfil Telegram estiver ativo. O comando `down` para os serviços e preserva o banco no volume `teko_sqlite`. [Guia do backend](backend/README.md)

Consulte o [índice da documentação](docs/README.md) e o [roteiro da demonstração física](docs/ROTEIRO-DE-DEMONSTRACAO-MVP.md).
