# Painel React do Tekó

Para execução com a API e o painel no mesmo endereço, siga o [README da raiz](../README.md). Para desenvolvimento, com Node.js 22 e npm, rode em `frontend/`:

```bash
npm ci
npm run dev
```

Abra o endereço mostrado pelo Vite. Em **Configurações**, escolha **Demonstração** para dados fictícios ou **Dados da API** para consultar o backend. Em execução direta, informe `http://localhost:8000` se o navegador e a API estiverem na mesma máquina. No celular, use o endereço de rede da máquina que roda a API, configure a origem do painel em `CORS_ORIGINS` e reinicie o backend.

```bash
npm test
npm run build
```

O build gera `dist/`. O [roteiro de demonstração](../docs/ROTEIRO-DE-DEMONSTRACAO-MVP.md) cobre o acesso em outra máquina e a validação com o nó físico.
