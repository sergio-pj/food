# SiteFood - Cardápio (mobile-first)

Rápido guia para testar localmente e ver em tempo real no celular.

Requisitos mínimos:
- Navegador atual
- Python (opcional) ou Node.js (opcional)

1) Rodar servidor estático (necessário para `fetch` do `cardapio.json`)

Usando Python (recomendado):

```powershell
# abra no diretório do projeto
python -m http.server 8000
# para ouvir em todas interfaces (abrir no celular):
python -m http.server 8000 --bind 0.0.0.0
```

Ou com Node (http-server):

```powershell
npx http-server -p 8000
```

Acesse no computador: http://localhost:8000

2) Abrir no celular (mesma rede)
- Descubra o IP local do seu PC (por exemplo `192.168.0.42`). No Windows: `ipconfig` e procurar "IPv4 Address".
- Abra no celular: `http://<SEU_IP>:8000` (ex: `http://192.168.0.42:8000`).

3) Live reload + pré-visualização em tempo real
- Recomendo instalar a extensão **Live Server** no VS Code. Ela abre um servidor com reload automático quando você salva arquivos.
- Para expor para o celular fora da rede local ou compartilhar com terceiros, use um túnel público:

Localtunnel (sem instalação global):

```powershell
# após iniciar o servidor na porta 8000
npx localtunnel --port 8000
# isso retorna uma URL pública que você pode abrir no celular
```

Ngrok (requer conta):

```powershell
ngrok http 8000
```

4) Sugestões de extensões
- `ritwickdey.LiveServer` — reload ao salvar
- `ms-vsliveshare.vsliveshare` — compartilhar sessão de edição (não faz preview automático)

5) Testes rápidos que fiz / ajustes sugeridos
- O projeto está mobile-first; o carrinho vira um bottom-sheet em telas pequenas.
- Se quiser, posso: melhorar animações, otimizar imagens reais, adicionar validação visual do formulário.

Se desejar, eu:
- rodo alguns ajustes adicionais focados em mobile (tamanhos, acessibilidade)
- configuro um pequeno script `start` no `package.json` com `http-server`
- mostro passo-a-passo para instalar e usar o `Live Server` e `localtunnel`

Diga qual opção prefere que eu faça em seguida.
