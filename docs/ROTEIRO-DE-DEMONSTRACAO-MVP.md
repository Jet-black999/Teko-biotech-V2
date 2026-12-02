# Roteiro de demonstração do MVP Tekó Biotech

Use este roteiro para montar o Tekó em outro computador, testar a rede da faculdade e demonstrar a coleta real do DHT11 no painel e no Telegram. A sonda de solo continua com a polaridade pendente, fora do aceite da demonstração.

```text
ESP32 com DHT11 → ESP-NOW → ESP32 gateway → Wi-Fi → API + SQLite no computador
                                                        ├─ Painel no navegador
                                                        └─ Bot → internet → Telegram
```

## 1. Prepare o computador e separe o hardware

- Leve as duas ESP32 identificadas como **nó sensor** e **gateway**, com cabos USB de dados. Use a versão do repositório que inclui `firmware/sensor_node`, `firmware/gateway` e o comando `seed-mvp-hardware`.
- Se algum fio soltar, confira o DHT11 com `DATA` no GPIO18, `VCC` em 3V3 e `GND` comum. O comparador do solo usa `DO` no GPIO23, 3V3 e `GND` comum, com `AO` desconectado. [Pinagem das placas](../firmware/README.md)
- Instale as dependências antes de sair, enquanto tiver acesso à internet. O projeto usa Python 3.12 no backend. Use Node.js 22 com npm, a versão de referência do build do frontend. Crie os ambientes virtuais no computador da apresentação.
- Leve acesso ao token do BotFather e ao ID do chat autorizado. Os arquivos `.env` e `firmware_config.h` ficam fora do Git. Em uma cópia nova, crie-os a partir dos respectivos exemplos e preencha os valores localmente.
- Confirme que `arduino-cli board list` detecta as duas placas. Se as portas forem iguais no nome ou ambíguas, conecte só uma placa por vez para identificar cada uma. O nome da porta muda de um computador para outro.

O ensaio usou o core `esp32:esp32` versão `3.3.8`, com a placa **ESP32 Dev Module** (`esp32:esp32:esp32`). Se faltar o core ou as bibliotecas do nó na nova máquina, rode estes comandos com o Arduino CLI instalado. [Guia oficial da Espressif](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html)

```bash
arduino-cli core update-index --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core install esp32:esp32@3.3.8 --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli lib install "DHT sensor library@1.4.7" "Adafruit Unified Sensor@1.1.15"
```

### Instale o backend, o painel e o bot

Abra terminais separados começando na raiz do projeto. Nos blocos do backend e do bot, a linha `source` ativa o ambiente no Linux ou macOS. No PowerShell, use `.\.venv\Scripts\Activate.ps1` no lugar dela. Se preferir rodar sem ativar o ambiente, substitua `python` nos comandos posteriores à criação da venv por `./.venv/bin/python` ou `.\.venv\Scripts\python.exe`, conforme o sistema. Se o seu terminal só reconhecer `python3` ou `py -3.12`, use esse comando para criar a venv.

**Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

**Painel**

```bash
cd frontend
npm ci
```

**Bot**

```bash
cd bot
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

## 2. Escolha a rede e anote o IP do computador

**Na faculdade**, comece com o computador e o gateway na rede de **2,4 GHz**. O firmware entra com SSID e senha. Se a rede exigir login institucional, certificado ou portal no navegador, confirme com a TI qual rede permite a conexão de dispositivos e a comunicação entre eles. Duas redes com nomes parecidos, como uma de 2,4 GHz e outra de 5 GHz, podem separar seus clientes. [Isolamento entre clientes Wi-Fi](https://documentation.meraki.com/Wireless/Operate_and_Maintain/How_Tos/Firewall_and_Traffic_Shaping/Wireless_Client_Isolation)

**Com o hotspot do celular**, ligue os dados móveis, escolha a faixa de **2,4 GHz** e conecte o computador à rede criada. A ESP32 gateway entrará nessa mesma rede depois que você gravar o nome e a senha no firmware. Valide o hotspot antes da apresentação, inclusive a comunicação entre os aparelhos. O computador usa os dados móveis para o bot conversar com o Telegram.

Descubra o **IPv4 do computador na rede escolhida** e o canal do Wi-Fi. Use o adaptador Wi-Fi conectado ao ponto de acesso.

| Sistema | IPv4 do computador | Canal do Wi-Fi |
| --- | --- | --- |
| Linux | `ip -4 addr` | `nmcli -f IN-USE,SSID,CHAN device wifi list` se usar NetworkManager. Veja a rede marcada com `*`. |
| Windows | `ipconfig` | `netsh wlan show interfaces` |

Se mudar da rede da faculdade para o hotspot, refaça a verificação de IPv4 e canal. Atualize `DASHBOARD_URL` e `CORS_ORIGINS` no passo 3 e reinicie a API para aplicar os novos valores. No passo 4, troque `WIFI_SSID`, `WIFI_PASSWORD` e `API_URL` antes de regravar o gateway. Ajuste o nó se o canal mudar.

## 3. Configure e inicie a API

Se `backend/.env` ainda não existir, copie `backend/.env.example` para `backend/.env`. Edite o arquivo `.env` e substitua `IP_DO_COMPUTADOR` pelo IPv4 do passo 2. Em `AUTHORIZED_TELEGRAM_CHAT_ID`, use o número informado pelo bot. Se ainda não tiver o ID, deixe o campo vazio e siga o passo 6 para obtê-lo.

```dotenv
AUTHORIZED_TELEGRAM_CHAT_ID=ID_DO_CHAT
DASHBOARD_URL=http://IP_DO_COMPUTADOR:5173/?node=node-mvp-01
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://IP_DO_COMPUTADOR:5173
```

No terminal de `backend/`, com o ambiente virtual ativo, inicialize o banco e cadastre o hardware. O comando `seed-mvp-hardware` prepara `gateway-mvp-01`, `node-mvp-01` e os três canais físicos.

```bash
python -m app.manage init-db
python -m app.manage seed-mvp-hardware
```

Em um banco novo, emita as credenciais abaixo. Guarde o primeiro token para `API_TOKEN` no gateway e o segundo para `BOT_SERVICE_TOKEN` no bot. Cada comando invalida o token anterior do mesmo serviço. Se estiver reaproveitando o banco e suas credenciais, use os valores já associados a ele.

```bash
python -m app.manage issue-token gateway-mvp-01
python -m app.manage issue-bot-token
```

Inicie a API e mantenha o terminal aberto.

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Valide a rede antes de regravar

1. No computador, abra `http://localhost:8000/health`. Se falhar, confira a saída do Uvicorn antes de investigar o Wi-Fi.
2. Abra `http://IP_DO_COMPUTADOR:8000/health` em outro dispositivo conectado à mesma rede do gateway. Se tiver um segundo aparelho, use-o como cliente do hotspot. O teste deve mostrar a resposta da API por rede local.
3. Se apenas `localhost` responder, confira o IPv4, se o Uvicorn iniciou em `0.0.0.0` e se a entrada **TCP 8000** é permitida no firewall do computador para a rede de teste. Para abrir o painel em outro aparelho, a entrada **TCP 5173** também precisa estar acessível. Com a configuração local correta e os aparelhos ainda isolados, use uma rede autorizada pela TI ou o hotspot já ensaiado.

## 4. Grave a configuração das ESP32

### Gateway

Na pasta `firmware/gateway/`, copie `firmware_config.example.h` para `firmware_config.h` se necessário. Preencha os campos abaixo. Use o canal observado no passo 2 em `GATEWAY_RADIO_CHANNEL`. O `1` no exemplo vale quando a rede escolhida está no canal 1.

```cpp
#define GATEWAY_ID "gateway-mvp-01"
#define WIFI_SSID "NOME_DA_REDE_2_4_GHZ"
#define WIFI_PASSWORD "SENHA_DA_REDE"
#define API_URL "http://IP_DO_COMPUTADOR:8000/api/v1/readings"
#define API_TOKEN "TOKEN_EMITIDO_PARA_O_GATEWAY"
#define GATEWAY_RADIO_CHANNEL 1
```

Da raiz do projeto, liste as portas e grave o gateway. Substitua `/dev/ttyUSB0` pela porta dessa placa, por exemplo `COM3` no Windows. Feche o monitor serial antes de gravar.

```bash
arduino-cli board list
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/gateway
arduino-cli upload --fqbn esp32:esp32:esp32 --port /dev/ttyUSB0 firmware/gateway
arduino-cli monitor --port /dev/ttyUSB0 --config baudrate=115200
```

No Serial, procure `LittleFS pronto` e `ESP-NOW pronto no canal N`. O gateway acompanha o canal real do Wi-Fi quando está conectado. Se o roteador escolher outro canal, ajuste o nó para esse canal. A mensagem de ESP-NOW também pode aparecer com o Wi-Fi fora do ar. A confirmação de que o enlace HTTP funcionou é `API confirmou accepted` para uma leitura nova.

### Nó sensor

Com as mesmas placas e o Wi-Fi no **canal 1**, o nó que usamos em casa já está configurado. Se mudar o canal ou precisar regravar o nó, crie ou edite `firmware/sensor_node/firmware_config.h` a partir do exemplo. Mantenha `NODE_ID` como `node-mvp-01`, preserve `NODE_USE_MOCK=0` e deixe `SOIL_WET_LEVEL=-1` para este ensaio. O valor de `NODE_GATEWAY_MAC` é o MAC mostrado no Serial do gateway. Para a placa usada no ensaio, foi `8C:94:DF:94:0F:A0`. Ajuste `NODE_RADIO_CHANNEL` ao canal da rede.

Da raiz do projeto, troque `/dev/ttyUSB1` pela porta do nó na máquina atual.

```bash
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/sensor_node
arduino-cli upload --fqbn esp32:esp32:esp32 --port /dev/ttyUSB1 firmware/sensor_node
arduino-cli monitor --port /dev/ttyUSB1 --config baudrate=115200
```

Espere pelos valores de temperatura e umidade do DHT11 e pelo `ACK do gateway`. Se o nó já tiver atingido o limite de tentativas durante a preparação, digite `r` e pressione Enter no **Serial do nó** depois que o gateway estiver funcionando. Isso retoma o envio do registro que ainda estava pendente.

## 5. Abra o painel com leituras reais

No terminal do `frontend/`, inicie o painel. O script de desenvolvimento já escuta na rede local. `--strictPort` mantém a porta prevista para o link do Telegram.

```bash
npm run dev -- --port 5173 --strictPort
```

1. No computador, abra [o painel do nó físico](http://localhost:5173/?mode=live&node=node-mvp-01). Em outro aparelho na mesma rede, abra `http://IP_DO_COMPUTADOR:5173/?mode=live&node=node-mvp-01`.
2. Confirme o modo **Dados da API** e selecione **ESP32 · Ponto de monitoramento MVP**. Se o navegador tiver guardado um endereço antigo da API, ajuste-o em **Configurações**. Use `http://localhost:8000` no computador que roda a API ou `http://IP_DO_COMPUTADOR:8000` no outro aparelho.
3. Confira a temperatura em °C e a umidade relativa em %. Após um novo ciclo, verifique que apareceu uma sequência nova em `http://localhost:8000/api/v1/devices/node-mvp-01/latest`. Isso confirma uma leitura nova mesmo quando o valor medido se repete. As leituras do firmware atual aparecem na tabela de histórico sem horário de aquisição.

## 6. Teste o Telegram

Crie `bot/.env` a partir de `bot/.env.example` se necessário. O bot roda no mesmo computador da API e a consulta por `127.0.0.1`. O token do BotFather identifica o bot no Telegram. A credencial `BOT_SERVICE_TOKEN` autentica o bot na API local.

```dotenv
TELEGRAM_TOKEN=TOKEN_DO_BOTFATHER
BACKEND_API_URL=http://127.0.0.1:8000
BOT_SERVICE_TOKEN=TOKEN_INTERNO_EMITIDO_NO_BACKEND
```

Pare o processo do mesmo bot na máquina antiga antes de iniciá-lo na nova. No terminal de `bot/`, com o ambiente virtual ativo, execute `python phytosense_bot.py`. Se ainda faltar o ID do chat, envie `/start` no chat do seu bot, copie o número para `AUTHORIZED_TELEGRAM_CHAT_ID` em `backend/.env` e reinicie a API.

Envie `/status` e confira os valores do DHT11. Envie `/painel` e teste o endereço no computador ou em um aparelho que alcance a rede local. O bot precisa de internet para responder. A coleta das ESP32, a API e o painel local podem continuar enquanto a rede local estiver funcionando.

## 7. Demonstre falha da API e recuperação da fila

1. Com as leituras chegando, mantenha as duas ESP32 ligadas e abra o Serial do gateway.
2. Pressione **Ctrl+C** apenas no terminal da API. Aguarde cerca de **20 segundos**. Observe `Persistido em LittleFS`, as novas sequências e a fila crescendo. O gateway tem capacidade para até 128 registros locais, por isso mantenha a interrupção curta.
3. Inicie a API com o mesmo comando e o mesmo banco. Confirme `/health`. Aguarde as retentativas, que podem demorar até cerca de um minuto após falhas repetidas, e procure `API confirmou accepted` ou `duplicate` e a remoção das pendências. Confira no histórico ou no Serial se as sequências anotadas foram entregues. Se o nó ainda estiver pausado, envie `r` no Serial dele.

No ensaio já concluído, a API ficou **21 segundos** sem responder. O gateway guardou **9 registros** e entregou todos após a retomada. Seis eram medidas válidas de temperatura e umidade do ar. Ao reenviar a leitura de temperatura da sequência `916`, a API retornou `duplicate` com o mesmo `reading_id`, e o SQLite manteve uma cópia. Os números de sequência serão outros na apresentação.

### Repita o teste de deduplicação, se precisar demonstrá-lo

Com a API ligada e pelo menos uma leitura válida do DHT11 no banco, entre em `backend/` com o ambiente virtual ativo e abra o interpretador com `python`. Cole o bloco abaixo. Informe o **token do gateway** quando solicitado. O trecho busca uma leitura física já gravada e reenvia o conteúdo original à API local.

```python
exec('''
import json
from getpass import getpass
from urllib.request import ProxyHandler, Request, build_opener
from app.config import load_settings
from app.database import Database

db = Database(load_settings().database_path)
with db.connection(readonly=True) as con:
    row = con.execute("""SELECT id, acquisition_json FROM readings
        WHERE gateway_id=? AND node_id=? AND channel_id=? AND quality=? AND source=?
        ORDER BY received_at DESC LIMIT 1""",
        ("gateway-mvp-01", "node-mvp-01", "air-temperature-01", "valid", "physical_sensor")).fetchone()

if row is None:
    print("Aguarde a primeira leitura válida do DHT11.")
else:
    reading = json.loads(row["acquisition_json"])
    identity = tuple(reading[k] for k in ("node_id", "node_boot_id", "sequence", "channel_id"))
    count_query = """SELECT COUNT(*) FROM readings
        WHERE node_id=? AND node_boot_id=? AND sequence=? AND channel_id=?"""
    with db.connection(readonly=True) as con:
        before = con.execute(count_query, identity).fetchone()[0]
    token = getpass("Token do gateway: ").strip()
    payload = {"schema_version": 1, "gateway_id": "gateway-mvp-01", "readings": [reading]}
    request = Request("http://127.0.0.1:8000/api/v1/readings",
        data=json.dumps(payload).encode(), method="POST",
        headers={"Content-Type": "application/json", "Authorization": "Bearer " + token})
    with build_opener(ProxyHandler({})).open(request, timeout=5) as response:
        result = json.load(response)["results"][0]
        print("HTTP", response.status, result["status"], "mesmo ID:", result.get("reading_id") == row["id"])
    with db.connection(readonly=True) as con:
        after = con.execute(count_query, identity).fetchone()[0]
    print("Cópias antes e depois:", before, after)
''')
```

O resultado esperado é `HTTP 200 duplicate mesmo ID: True` e `Cópias antes e depois: 1 1`.

## Diagnóstico rápido no dia

| O que você vê | O que conferir |
| --- | --- |
| A ESP32 não aparece no Arduino CLI | Troque por um cabo USB com dados, teste outra porta USB e confira o driver do adaptador CP210x se o sistema não reconhecer a placa. |
| O DHT11 imprime valores, mas o nó não recebe ACK | Confira o MAC do gateway, o canal das duas placas e se o gateway mostrou `LittleFS pronto`. Se o nó esgotou as tentativas, digite `r` no Serial do nó após corrigir a causa. |
| O gateway mostra `Falha HTTP/rede` | Teste `/health` a partir de outro cliente. Confira IP, porta, rota `/api/v1/readings` e se o gateway entrou no Wi-Fi escolhido. |
| O gateway mostra HTTP `401` ou `403` | Confira se `API_TOKEN` foi emitido no banco que a API está usando e se corresponde a `GATEWAY_ID`. |
| A API rejeita uma leitura mesmo com HTTP `200` | Leia o motivo no Serial e confira o cadastro do nó e dos canais. Depois de corrigir a causa, envie `r` no **Serial do gateway** para tentar novamente os arquivos `.blocked`. |
| O painel abre, mas não mostra as leituras | Selecione o nó físico em **Dados da API**, confira o endereço da API e veja se o Serial do gateway registra `accepted`. |
| `/status` funciona, mas `/painel` não abre no outro aparelho | Confira `DASHBOARD_URL`, o acesso local à porta `5173` e se o aparelho está na rede que alcança o computador. |
| O bot não responde | Confira a internet do computador, a API local, o chat autorizado, o token interno e se há apenas um processo rodando para esse bot. |

Se a faculdade bloquear o tráfego e o hotspot não estiver disponível, mostre o DHT11 e os ACKs pelo Serial se o enlace entre as placas estiver ativo. No painel, use o modo **Demonstração** e identifique os dados como simulados.

Para aprofundar, consulte o [guia do firmware](../firmware/README-DEV3.md), o [guia da API](../backend/README.md) e o [guia do Telegram](../bot/README.md).
