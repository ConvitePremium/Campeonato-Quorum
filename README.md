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

## Modalidades e calendário automático (V4)

Ao abrir, selecione a modalidade. Os dados de cada opção são mantidos separadamente no navegador; a versão anterior é reconhecida como pontos corridos + mata-mata.

- **Pontos corridos + mata-mata:** jogo único entre todos os pares; os quatro primeiros disputam semifinais, final e terceiro lugar; os dois últimos jogam o Bostinha.
- **Grupos A × B:** distribuição alternada para equilibrar o número de participantes. Apenas confrontos entre grupos. Os dois primeiros de cada grupo jogam semifinais cruzadas; o último de cada grupo joga o Bostinha. É necessário um mínimo de três times por grupo.
- **Mata-mata direto:** fases eliminatórias até quatro semifinalistas; com número irregular de participantes, alguns avançam sem jogar. Com menos de quatro times não há duas semifinais completas.

Cadastre os times em **Times**. O calendário gera os confrontos automaticamente e prioriza equipes que estão há mais partidas sem jogar. Ao incluir um time, os confrontos finalizados permanecem, e os pendentes são reorganizados. A ordem é uma heurística, não uma garantia de descanso uniforme em qualquer número de equipes.

No mata-mata direto, novos participantes podem ser encaixados antes do início das semifinais. Se uma preliminar já tiver resultado, o novo time aguarda a fase seguinte; jogos já realizados permanecem registrados. Nos formatos com classificação, a admissão termina quando existe resultado na fase decisiva. A classificação é fechada somente após todos os jogos classificatórios.

Os placares são locais ao navegador; exporte backups de cada modalidade. Para hospedar no GitHub Pages, envie index.html, style.css e app.js para a raiz do repositório.

## Correção V5.1 – grupos de tamanho diferente
É possível gerar os jogos com número ímpar de equipes. O número de partidas informado é uma meta; o sorteio maximiza os jogos cruzados únicos até esse limite, equilibrando as quantidades por grupo. Caso uma equipe ficasse sem jogo, o sistema inclui um confronto adicional para ela. Resultados anteriores não são alterados. A classificação continua por pontos dentro de cada grupo, dois primeiros classificados e último no Bostinha.
