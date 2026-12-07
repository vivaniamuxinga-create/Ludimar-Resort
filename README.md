# Ludimar Resort — Website em HTML5 e CSS3

## Como abrir (sem internet)
1. Extraia o ZIP para uma pasta.
2. Faça duplo clique em **index.html**. Abre em qualquer navegador.
3. A área administrativa abre em **admin/index.html** (ligação no rodapé do site).

Usa HTML5, CSS3 e JavaScript puro (pasta `js/`). Não há frameworks, bibliotecas, CDN nem Google Fonts. Tudo usa caminhos relativos.

## O que tem de preencher (procure estes textos com "Localizar e substituir" no editor)
| Texto | Substituir por |
|---|---|
| `[MORADA A PREENCHER]` | Morada do Ludimar Resort |
| `[TELEFONE A PREENCHER]` | Telefone |
| `[E-MAIL A PREENCHER]` | E-mail |

Aparecem no rodapé de todas as páginas e em `contactos.html`.

## Redes sociais
Os links actuais levam apenas à aplicação (instagram.com, facebook.com, tiktok.com).
Procure o comentário `TROCAR` nos ficheiros HTML e substitua os 3 links pelos das páginas do resort.
Estão no rodapé de cada página e em `contactos.html`.

## Estrutura
- `index.html`, `sobre.html`, `servicos.html`, `galeria.html`, `testemunhos.html`, `blog.html`, `faq.html`, `reservas.html`, `contactos.html`, `newsletter.html`, `privacidade.html`, `termos.html`, `sitemap.html`, `404.html`
- `admin/` — interface administrativa visual (login, dashboard, reservas, alojamentos, pagamentos, funcionários, reembolsos, relatórios)
- `css/style.css`, `css/responsivo.css`, `css/admin.css`
- `assets/images`, `assets/fonts` (Crimson Text e Open Sans, licença OFL incluída), `assets/icons`

## JavaScript (todas as páginas)
- `js/common.js`: armazenamento, datas, utilitários. `js/main.js`: site público. `js/admin.js`: área administrativa.
- Site: menu móvel, formulários validados (reserva, contacto, newsletter), contagem de noites, pesquisa no FAQ, ampliação de fotografias.
- Admin: primeiro acesso cria a conta de gerente. Depois: login com perfis (Gerente/Funcionário), reservas com verificação de disponibilidade, alojamentos com fotografia, pagamentos (Multicaixa/AppyPay, registo manual), contas de funcionários, cancelamentos e reembolsos (só o gerente autoriza), dashboard e relatórios com exportação `.csv` (abre no Excel).

## Limitações (sem servidor)
- Os dados ficam no `localStorage` do navegador: só existem neste computador e navegador. Limpar os dados do navegador apaga-os. Exporte relatórios para guardar cópias.
- O login é verificado no próprio navegador: separa perfis, mas não é segurança real.
- Os pedidos de reserva, mensagens e subscrições do site ficam guardados localmente; não são enviados por e-mail nem pela internet.
- Multicaixa e AppyPay: o registo é manual. O processamento real exige integração com esses serviços.
- Se abrir o site em outro navegador ou computador, os dados não aparecem.

## Conteúdo por completar (sem dados inventados)
- Testemunhos: espaços reservados. Acrescente depoimentos reais.
- Fotografias de outros alojamentos, de eventos e de mais experiências: espaços reservados na galeria e na homepage.
- História do resort (ano e marcos reais), preços e condições de cancelamento.
- Textos de privacidade e termos são texto-base: reveja antes de publicar.
- Fotografia `por-do-sol-molhe-jacuzzi.jpg` tem baixa resolução (440 px de largura, vem do WhatsApp). Substitua pelo original, se existir.
- A imagem de referência de design não chegou: a identidade usa as cores das suas fotografias.
