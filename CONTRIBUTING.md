# Contribuição ao Tekó Biotech

Abra uma branch para a mudança e envie um PR com o problema, o resultado esperado e os testes executados. Separe mudanças de interface, firmware e operação quando puderem ser revisadas de forma independente.

## Validação do MVP

- Na raiz, rode `python -m pytest` em um ambiente com as dependências de `backend/requirements.txt` e `bot/requirements.txt`.
- Em `frontend/`, rode `npm ci`, `npm test` e `npm run build`.
- Na raiz, confira `docker compose config --quiet` e suba o projeto conforme o [README](README.md) quando a mudança afetar a execução.
- Para mudanças de bancada, compile os sketches de `firmware/sensor_node/` e `firmware/gateway/`. Siga o [roteiro da demonstração](docs/ROTEIRO-DE-DEMONSTRACAO-MVP.md) para validar uma leitura física.

Use os arquivos de exemplo para documentar variáveis e mantenha configurações locais, credenciais e bancos fora do Git. Atualize o [índice da documentação](docs/README.md) quando mudar um fluxo de instalação, teste ou demonstração.
