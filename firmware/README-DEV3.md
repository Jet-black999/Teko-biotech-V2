# Firmware ESP32 — Dev 3

O nó usa um DHT11 no GPIO18 e a saída digital do comparador de solo no GPIO23. A pinagem completa, a instalação da biblioteca e o teste em bancada estão no [guia de montagem](README.md). O gateway recebe as leituras por ESP-NOW e usa Wi-Fi para encaminhá-las à API FastAPI.

O firmware está integrado ao repositório em `firmware/`. Os sketches ficam em `sensor_node/sensor_node.ino` e `gateway/gateway.ino`; o [guia da pasta](README.md) apresenta os caminhos atuais. A reorganização de 13/11/2026 preservou o código existente.

## O que foi conferido na branch remota

Na branch main do repositório, docs/PLANO-EQUIPE-MVP.md e docs/CONTRATO-API-V1.md existem, mas encaminham para as seções correspondentes de PLANO-DO-PROJETO.md. A parte 2 desse plano é o contrato usado aqui: POST /api/v1/readings, envelope com schema_version, gateway_id e readings, e confirmação por leitura (accepted, duplicate, rejected ou conflict).

Referências consultadas: [plano e contrato na branch main](https://github.com/brunoluiztv/PROJETO-HACKATON-2026/blob/main/PLANO-DO-PROJETO.md), [atalho do plano da equipe](https://github.com/brunoluiztv/PROJETO-HACKATON-2026/blob/main/docs/PLANO-EQUIPE-MVP.md) e [atalho do contrato](https://github.com/brunoluiztv/PROJETO-HACKATON-2026/blob/main/docs/CONTRATO-API-V1.md).

Antes da alteração, os dois sketches eram mocks iguais: imprimiam JSON pela Serial e usavam o inteiro fictício 1234. O exemplo mock foi mantido no nó, claramente identificado, mas a saída agora usa ESP-NOW.

## Decisões do firmware

- O nó físico coleta os três canais automaticamente. O intervalo padrão é de 5000 ms. `NODE_USE_MOCK=1` permite testar o rádio com uma leitura fictícia após digitar `r`, usando um canal de demonstração cadastrado.
- Cada inicialização cria um `node_boot_id` aleatório. As três amostras do ciclo têm o mesmo `node_uptime_ms`; cada canal sai em um pacote com sua própria sequência e identificação. O nó envia um pacote por vez e confere o boot, a sequência e o canal no ACK. Após três tentativas sem resposta, ele mantém a leitura em RAM e aguarda `r` no Serial para retransmitir os mesmos bytes. O restante do ciclo espera esse ACK.
- O protocolo ESP-NOW tem versão e campos serializados em bytes, sem depender do padding de struct. O pacote fica limitado a 250 bytes. O callback do gateway apenas copia MAC e pacote para uma fila de RAM.
- O gateway grava cada leitura como arquivo separado em LittleFS e só então envia o ACK. Identificadores do protocolo de rádio aceitam até 40 caracteres ASCII. São aceitos até 128 arquivos locais no total, incluindo pendências, temporários de gravação e diagnósticos .blocked; com LittleFS indisponível, gravação falha ou limite cheio, o gateway não confirma ao nó.
- LittleFS foi escolhido porque os sketches já usam o ambiente Arduino e não há placa, pinos de SD ou configuração PlatformIO definida. Ele usa a flash da placa e dispensa fiação adicional. A placa precisa de uma tabela de partições com uma partição de dados disponível. O sketch chama LittleFS.begin(false): não formata a flash se a montagem falhar. Não usa NVS como log de leituras.
- O callback de rádio não faz acesso ao flash nem HTTP. O processamento da fila acontece no loop().
- Para o POST, o gateway serializa o JSON do contrato sem mudar a medição. O envio usa Bearer token, exatamente POST /api/v1/readings e um registro por lote. O arquivo só é removido após HTTP 200 e estado accepted ou duplicate com os mesmos IDs. Rejeições/conflitos permanecem em arquivo .blocked, e a resposta da API aparece na Serial. Depois de corrigir o motivo, digite r no Serial do gateway para reativar arquivos .blocked. Falhas de rede e autenticação mantêm o .json e usam atraso crescente entre tentativas.
- A deduplicação local cobre registros que ainda estão na fila. Depois que um registro é aceito e removido localmente, o contrato da API é a proteção para um retransmitido tardio: a API deve devolver duplicate para a mesma identidade e conteúdo. IDs repetidos com conteúdo diferente devem retornar conflict.
- O gateway segue o canal do Wi-Fi quando conectado e informa esse canal pela Serial. Se iniciar sem Wi-Fi, precisa de GATEWAY_RADIO_CHANNEL configurado com o canal real. Cada nó usa esse mesmo canal. Esse é o canal de rádio; não é o channel_id da medição.

## Configurar sem versionar segredos

1. Na instância do backend que receberá os dados, inicialize o banco e cadastre o hardware. Dentro de `backend/`, rode `python -m app.manage init-db`, `python -m app.manage seed-mvp-hardware` e `python -m app.manage issue-token gateway-mvp-01`. No Docker Compose, use `docker compose exec backend python -m app.manage seed-mvp-hardware` e o mesmo prefixo para `issue-token`. Emita o token uma vez e guarde o valor localmente. Emitir outro invalida o anterior.
2. Copie `gateway/firmware_config.example.h` para `gateway/firmware_config.h`. Defina `GATEWAY_ID` como `gateway-mvp-01` e preencha `WIFI_SSID`, `WIFI_PASSWORD` e `API_TOKEN`. Use o IP do notebook na rede local e a porta em que a API está disponível, por exemplo `http://IP_DO_NOTEBOOK:8000/api/v1/readings`.
3. Grave o gateway e abra o Serial Monitor em 115200. Copie o MAC STA do gateway para a configuração do nó. Após conectar ao roteador, copie o canal mostrado como ESP-NOW pronto no canal ....
4. Copie `sensor_node/firmware_config.example.h` para `sensor_node/firmware_config.h`. Mantenha `NODE_ID` como `node-mvp-01` ao usar o cadastro do passo 1. Preencha `NODE_GATEWAY_MAC`, `NODE_RADIO_CHANNEL` e a polaridade medida em bancada. Os arquivos `firmware_config.h` são ignorados pelo Git.
5. Grave o nó e acompanhe o Serial a 115200. Espere uma amostra de cada canal e verifique o ACK de cada pacote. Na API, consulte `GET /api/v1/devices/node-mvp-01/latest`. No painel, selecione **ESP32 · Ponto de monitoramento MVP**.

O sketch não contém nenhum IP, MAC, SSID, senha, token ou canal real. Se o roteador mudar de canal, atualize NODE_RADIO_CHANNEL no nó e confirme o canal atual impresso pelo gateway.

## Gravar as placas

1. Abra cada `.ino` pela pasta do sketch no Arduino IDE ou use o Arduino CLI. O core Arduino-ESP32 fornece Wi-Fi, ESP-NOW, HTTPClient e LittleFS. O nó também usa a biblioteca `DHT sensor library` da Adafruit.
2. Para o nó ESP32 DevKit de 30 pinos com ESP32-WROOM, selecione `ESP32 Dev Module` (`esp32:esp32:esp32`). Identifique a porta de cada placa com `arduino-cli board list` e selecione o modelo correspondente para o gateway.
3. No gateway, selecione uma tabela de partições que tenha partição de dados para o LittleFS. Se não souber qual serve à placa, confirme antes com a equipe de hardware.
4. Grave primeiro o gateway e depois o nó. Abra os monitores seriais a 115200 para obter MAC/canal e acompanhar ACKs e sincronização.

Esses são passos de configuração; a compilação e o teste físico ainda precisam ser feitos no modelo de placa e na versão de core que a equipe usar.

## Descobrir a rede local quando os dados forem fornecidos

- No gateway, use a linha MAC STA do gateway do Serial Monitor; não use um MAC copiado de outro ESP32.
- Para obter o canal, aguarde a linha ESP-NOW pronto no canal N depois de o gateway se conectar à rede. Configure esse mesmo número no nó. Para iniciar recepção com o ponto de acesso fora do ar, informe esse canal já conhecido em GATEWAY_RADIO_CHANNEL.
- No Windows, rode ipconfig no notebook e use o IPv4 do adaptador conectado ao mesmo Wi-Fi do gateway. No Linux, consulte ip addr; no macOS, ifconfig. Use o endereço LAN do notebook na API_URL, não localhost nem o endereço público.
- A FastAPI precisa aceitar conexões na LAN e o firewall do notebook precisa permitir a porta escolhida. O caminho HTTP permanece /api/v1/readings.

## Canais e contrato v1

| Canal | Sensor | Perfil v1 | Resultado |
| --- | --- | --- | --- |
| `air-temperature-01` | `air-sensor-01` | `air-temperature` | Número em °C |
| `air-humidity-01` | `air-sensor-01` | `air-humidity` | Número em % de umidade relativa |
| `soil-moisture-digital-01` | `soil-sensor-01` | `soil-moisture-digital` | Booleano. `true` indica úmido e `false` indica seco. |

O perfil `soil-moisture` continua representando porcentagem no cadastro de demonstração. O cadastro `seed-mvp-hardware` só inclui os três canais da tabela. O gateway já suporta `numeric`, `boolean` e `sensor_error`, então o MVP usa os formatos de rádio e HTTP v1. O valor elétrico bruto de DO é exibido no Serial. O exemplo mostra uma leitura de solo úmido.

    {
      "schema_version": 1,
      "gateway_id": "gateway-mvp-01",
      "readings": [
        {
          "node_id": "node-mvp-01",
          "node_boot_id": "ad90f27dcb4b3b4e57e2d1e4e4e1f1b2",
          "sequence": 42,
          "sensor_id": "soil-sensor-01",
          "channel_id": "soil-moisture-digital-01",
          "profile_id": "soil-moisture-digital",
          "profile_version": 1,
          "result": { "kind": "boolean", "value": true },
          "quality": "valid",
          "source": "physical_sensor",
          "measured_at": null,
          "time_quality": "unknown",
          "node_uptime_ms": 420000
        }
      ]
    }

O gateway envia `measured_at: null` e `time_quality: "unknown"`. A medição aparece no painel e na tabela de histórico. O gráfico por horário de aquisição exige um relógio sincronizado.

## Ambiente e pendências

Os callbacks ESP-NOW incluem adaptação para cores Arduino-ESP32 2.x e 3.x. Se LittleFS não montar, confira a tabela de partições do gateway antes de operar. A montagem com `LittleFS.begin(false)` evita formatar uma partição que possa conter pendências.

O teste completo exige o gateway ligado com LittleFS montado, o mesmo canal de rádio nas duas placas e a API acessível com o token cadastrado. Confira a recuperação interrompendo temporariamente a API. O nó deve continuar recebendo ACK enquanto houver espaço na fila do gateway. Ao restabelecer a API, confira os envios `accepted` ou `duplicate` e a redução da fila.
