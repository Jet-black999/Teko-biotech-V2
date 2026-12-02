# Inventário de legado do Tekó

O MVP de Sistemas Distribuídos usa o painel React em `frontend/`, a API FastAPI em `backend/app/` e o bot `bot/phytosense_bot.py`. O Compose e os Dockerfiles identificam os três pontos de entrada. Os guias de gravação identificam os dois sketches de bancada. O inventário cobre arquivos versionados e alterações de projeto pendentes no diretório de trabalho. Credenciais locais, bancos de execução, caches, dependências instaladas e builds ficam fora da contagem.

## Consultar as marcas

O atributo Git `teko-status` registra a classificação de cada caminho. Os valores `legado` e `historico` identificam os candidatos a arquivamento. O comando abaixo lista ambos, inclusive arquivos em diretórios antigos com espaços no nome.

```bash
git ls-files --cached --others --exclude-standard | git check-attr --stdin teko-status | grep -E ': (legado|historico)$'
```

Para consultar um arquivo específico, use, por exemplo, `git check-attr teko-status -- firmware/gateway/gateway.ino`. As regras completas ficam em [.gitattributes](../.gitattributes).

| Marca | Significado para a manutenção |
| --- | --- |
| `legado` | Implementação, teste ou ferramenta de uma versão substituída. |
| `historico` | Registro de entrega, apresentação ou processo da equipe anterior. |
| `misto` | Contém informação ainda útil junto com trechos que exigem atualização. |
| `apoio` | Uso opcional, como bancada, identidade visual ou operação fora do Compose. |
| `revisar` | Configuração ou política que pode ter efeito no repositório ou em serviços externos. |
| `atual` | Código, teste, configuração ou documentação usados para desenvolver ou operar o MVP. |

## Implementações substituídas

O commit de referência antes da limpeza é `d58d29e`. Para recuperar um arquivo daquele estado, use `git show d58d29e:caminho/do/arquivo`.

Os módulos, testes e scripts antigos do backend e do bot e os sketches avulsos foram retirados da árvore ativa. A tabela mantém os nomes para localizar o material no histórico. `web/`, `legacy/`, `extension/` e os arquivos de hospedagem e governança continuam disponíveis enquanto a equipe verifica as publicações externas.

| Caminhos a arquivar como legado | Evidência e destino atual |
| --- | --- |
| `web/`, `legacy/web/`, `legacy/dashboard/` | Versões anteriores do site e do painel, incluindo JavaScript, imagens, dependências vendorizadas, service workers e configurações de publicação. A imagem do frontend compila `frontend/src/`. O índice `legacy/README.md` ainda ajuda a localizar esses protótipos. |
| `extension/` | A extensão de navegador tem manifesto próprio para o AgroSponge. O painel atual é servido pelo Nginx do frontend. |
| `backend/server.py`, `backend/database.py`, `backend/seed.py`, `backend/seed_demo_data.json`, `backend/motor_predicao.py`, `backend/llm_engine.py` | API anterior de telemetria, banco, predição e diagnóstico. O Compose executa `app.main:app`. Os homônimos **`backend/app/database.py` e `backend/app/seed.py` são atuais**, assim como as migrações e os dois catálogos em `backend/app/`. |
| `backend/tests/test_api.py`, `backend/tests/test_llm.py` | Importam `backend.server` e exercitam o contrato anterior. Os testes de ingestão, consultas, áreas, simulador, alertas, notificações e bot exercitam a API atual. |
| `bot/agrosponge_telegram_bot.py`, `bot/conteudo.py`, `bot/classificador.py`, `bot/roteamento.py` | Atendimento anterior do AgroSponge, com classificação de imagem e roteamento próprios. O Phytosense consulta a API por `backend_client.py` e `monitoring.py`. |
| `bot/telemetria.py`, `bot/audio_processor.py`, `bot/tests/test_audio.py` | Fluxo anterior de áudio e diagnóstico ligado a `/api/telemetria`. A configuração de build do bot seleciona os módulos do atendimento atual. |
| `ESPs32 - Hard/`, `Gateway.ino` na raiz | Árvore anterior ao diretório oficial e sketch avulso de leitura analógica e rádio. As alterações recentes de bancada estão em `firmware/sensor_node/` e `firmware/gateway/`. |
| `firmware/esp32_phytosense_node.ino`, `firmware/esp32_phytosense_gateway/`, `firmware/esp32_phytosense_arduino/` | Alternativas anteriores para nó fitoeletrônico, gateway de telemetria e potencial matricial. A pinagem e o protocolo de referência para a montagem atual estão no [guia do firmware](../firmware/README.md). |
| `iniciar_servidor.bat`, `testar_cenario_pitch.bat`, `testar_cenario_pitch.py` | Iniciam `backend.server:app` ou chamam `/api/telemetria` para o pitch. O fluxo atual usa Compose, `app.manage` e `/api/v1/`. |

## Material histórico e documentos com uso parcial

| Caminhos | Motivo da marca |
| --- | --- |
| Modelo anterior de PR e guia anterior de contribuição | O modelo preenchido com a entrega do simulador 3D e as regras do hackathon estão no commit de referência. Os caminhos ativos agora documentam o MVP. |
| `docs/PLANO-DO-PROJETO.md`, `docs/BIOSSENSOR-LOGICA-E-MERCADO.md`, `docs/CHAT-ANTIGRAVITY.md`, `docs/antigravity.md`, `docs/codex.md` | Proposta do biossensor, decisões e especificações da implementação anterior. O **plano homônimo na raiz** contém o contrato v1 e o cadastro por área. |
| `skills/` | Playbooks da proposta de predição, do biossensor e da rede Ninhura. O guia de acessibilidade rural tem marca `misto` pelos critérios de interface que ainda podem ser aproveitados. |
| `docs/RELATORIO-PROJETO.md`, `docs/ORGANIZACAO-REPOSITORIO.md`, `docs/QODO-AUTOMATION.md`, `docs/evidencias/mobile_360_validado.png` | Relato, mapa de movimentações, processo de revisão e evidência de apresentação de etapas anteriores. |
| `backend/TESTE-MANUAL-ENTREGA-2.md`, `backend/TESTE-MANUAL-ENTREGA-3.md` | Roteiros de versões anteriores do esquema. O aceite em `backend/ENTREGA-FINAL-BACKEND.md` é misto porque ainda descreve ensaios de ingestão e entrega de alertas. |
| `assets/hackathon-poster.jpg`, `bot/assets/bot_avatar_hackathon.png`, `bot/finalizar end-to-end ,criar uma imagem d` | Material do evento e anotação de tarefas. Os demais recursos de marca foram classificados como apoio. |
| READMEs da raiz, de `frontend/`, de `backend/` e de `docs/`, planos da raiz, `docs/PLANO-EQUIPE-MVP.md`, `docs/DIRECAO-PORTAL-TEKO.md`, `docs/PLANO-FRONTEND-ADAPTAVEL.md`, `docs/ACESSIBILIDADE-UX.md` | Documentos mistos. Preservar contrato, comandos atuais, navegação e critérios reutilizáveis. Tratar divisões de trabalho, contagens de testes e estados datados como registros da respectiva entrega. |

## Caminhos que merecem distinção antes de uma limpeza

- **Hardware de bancada.** Preservar os dois sketches oficiais, os dois `firmware_config.example.h` correspondentes e os três guias Markdown de `firmware/`. O cadastro `seed-mvp-hardware` corresponde ao DHT11 e à entrada digital de solo. O cadastro `seed-sensor-demo` serve à apresentação de quatro canais, incluindo chuva e umidade de solo em percentual. Já `firmware/teste_sensor_solo_gpio34.ino` é um diagnóstico opcional da saída analógica, separado do firmware de bancada atual.
- **Bot e execução local.** `bot/setup_telegram_bot.py` encaminha para o configurador atual. `iniciar_bot.bat` também chama o bot atual, como atalho para Windows. `bot/railway.json` é uma alternativa de hospedagem. O estado de uma publicação remota depende da conta Railway.
- **Testes e simuladores.** O `pytest.ini` cobre os testes atuais de `backend/tests/` e `bot/tests/`. O simulador integrado, os exemplos de `backend/examples/`, os dados de demonstração do React e `docs/SIMULACAO-INTEGRADA.md` fazem parte dos fluxos atuais.
- **Governança externa.** `.coderabbit.yaml` e `.pr_agent.toml` ainda contêm critérios do biossensor antigo e podem orientar integrações de revisão. `codeql-placeholder.cpp` é um arquivo auxiliar de análise C/C++. O checkout não contém workflows em `.github/workflows/`. O uso dessas integrações depende também das configurações do GitHub. `SECURITY.md` contém uma política de exemplo com versões genéricas. Os dois modelos em `.github/ISSUE_TEMPLATE/` ainda servem para abrir bugs e melhorias.
