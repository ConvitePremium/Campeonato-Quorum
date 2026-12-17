# Gestão de Campeonato

Engine estática e responsiva, em português, sem instalação, dependências externas ou banco de dados.

## Publicar no GitHub Pages

1. Crie um repositório público no GitHub.
2. Envie **index.html**, **style.css**, **app.js**, **.nojekyll** e, opcionalmente, este README para a raiz do repositório.
3. Em Settings > Pages, selecione Deploy from a branch, escolha main e / (root), depois Save.
4. Aguarde a publicação e abra o endereço exibido pelo GitHub Pages.

Também é possível abrir index.html diretamente, mas o salvamento local em arquivos pode variar conforme o navegador. O GitHub Pages é recomendado.

## Uso

- Cadastre os times com nome e cor em Times.
- Em Partidas, escolha os times e preencha os dois placares. Deixe ambos vazios para criar um jogo pendente.
- Edite ou exclua os jogos posteriormente. A classificação e os destaques serão recalculados.
- Classificação: 3 pontos por vitória, 1 por empate, 0 por derrota. Desempate por pontos, vitórias, saldo de gols, gols pró e ordem alfabética.
- Estatísticas: gols pró/contra, rankings, médias por jogo, aproveitamento, últimas cinco partidas, jogos sem marcar/sofrer, goleadas e vitórias.
- Configurações: personalize o nome, carregue uma demonstração, faça backup/importação JSON ou reinicie.
- Exporte a classificação em CSV na página de Classificação.

## Persistência

Os dados são privados ao navegador/dispositivo e à origem do site, armazenados por localStorage. Não há sincronização entre celulares, computadores ou visitantes. Limpar os dados do navegador pode apagar o campeonato; faça backups JSON regularmente. O backup permite transferir os dados entre navegadores. Visitantes de um link público do GitHub Pages não verão automaticamente seus placares locais.

O painel começa vazio; o exemplo fictício é opcional. Os destaques de ataque e defesa consideram apenas times com jogos finalizados, exibem todos os empatados e usam totais de gols. A tabela de médias permite comparar times com números diferentes de partidas.

## Fase final (mata-mata)

- Cadastre pelo menos seis times distintos. A aba **Mata-mata** projeta os confrontos pela tabela atual: 1º × 4º, 2º × 3º e os dois últimos no jogo do Bostinha.
- Após terminar a primeira fase, clique em **Iniciar mata-mata** para congelar os confrontos. Digite apenas os placares; a final recebe automaticamente os vencedores das duas semifinais e a disputa de terceiro lugar recebe os perdedores.
- Em caso de empate, informe o placar dos pênaltis, que deve definir um vencedor. A final indica o campeão, a disputa de terceiro lugar indica o 3º e 4º colocados, e o jogo do Bostinha indica o perdedor.
- Os jogos decisivos são separados da tabela e estatísticas da primeira fase. Se a classificação mudar após iniciar o mata-mata, a chave fica preservada e um aviso é mostrado. Reinicie apenas a fase final se for necessário atualizar os confrontos.
- Editar uma semifinal de forma que mude o finalista limpa os placares da final e da disputa de terceiro lugar para evitar resultados inconsistentes. O backup JSON inclui a fase final; backups antigos continuam compatíveis.
