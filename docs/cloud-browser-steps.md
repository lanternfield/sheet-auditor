# Passos no browser: Google Cloud e Marketplace

Usa a conta aht8am8p@mail.grokbot.com. Se aparecer um pedido de faturação, cartão ou Google Cloud Free Trial, pára e pergunta antes.

## 1. Criar o projeto Cloud

1. Abre https://console.cloud.google.com/projectcreate.
2. Se aparecer o ecrã inicial com os termos de serviço, aceita apenas os termos básicos. Não cliques em "Start free trial" nem atives a faturação.
3. Project name: Sheet Auditor. Location: No organization. Clica em **Create**.
4. No painel do projeto (IAM & Admin → Settings), copia o **Project number** (só números, diferente do Project ID).

## 2. Configurar o consentimento OAuth

1. Com o projeto selecionado, abre https://console.cloud.google.com/auth/overview e clica em **Get started**.
2. App name: Sheet Auditor. User support email: aht8am8p@mail.grokbot.com → **Next**.
3. Audience: **External** → **Next**.
4. Contact information: aht8am8p@mail.grokbot.com → **Next**. Aceita a política de dados de utilizador → **Continue** → **Create**.
5. Em **Branding**:
   - App home page: https://lanternfield.github.io/sheet-auditor/
   - Privacy policy: https://lanternfield.github.io/sheet-auditor/privacy.html
   - Terms of service: https://lanternfield.github.io/sheet-auditor/terms.html
   - Logótipo: deixa vazio por agora; adicionar um logótipo pode levar a verificação da marca. O ícone da loja carrega-se no Store Listing.
   - Se pedir Authorized domains, não compres um domínio. Tenta guardar sem domínio ou com lanternfield.github.io; se for rejeitado, deixa as ligações só no Store Listing e regista o erro.
   - **Save**.
6. Em **Data Access** → **Add or remove scopes** → adiciona manualmente apenas:
   - https://www.googleapis.com/auth/spreadsheets.currentonly
   - https://www.googleapis.com/auth/script.container.ui
   - **Add to table** → **Update** → **Save**.
7. Em **Audience** → **Test users**, adiciona aht8am8p@mail.grokbot.com. Antes de submeter a app pública, clica em **Publish app** para passar para In production.

## 3. Ligar o Apps Script ao projeto Cloud

1. Abre https://script.google.com/d/139nBq8TSSu8v3cqJijksm6H-v98ypECQFOUgtSWsqGpBXM1Vh6GkWoG6/edit.
2. **Project Settings** (roda dentada) → **Google Cloud Platform (GCP) Project** → **Change project**.
3. Cola o **Project number** → **Set project**.
4. Faz o teste manual em docs/qa-checklist.md e tira pelo menos uma captura de ecrã.

## 4. Marketplace SDK: App Configuration

1. Abre https://console.cloud.google.com/apis/library/appsmarket-component.googleapis.com com o projeto selecionado → **Enable**. Confirma que é o Google Workspace Marketplace SDK.
2. Abre **APIs & Services → Google Workspace Marketplace SDK → App Configuration**. Aceita os termos do Marketplace se aparecerem.
3. App visibility: **Public**. A escolha não pode ser alterada depois de guardar a configuração. Para ser encontrado na pesquisa, escolhe a opção visível/listada, não Unlisted.
4. Installation settings: **Individual + Admin Install**.
5. App integration: **Editor add-on** → **Google Sheets**.
   - Script ID: 139nBq8TSSu8v3cqJijksm6H-v98ypECQFOUgtSWsqGpBXM1Vh6GkWoG6
   - Version: **1**
6. OAuth scopes: os mesmos dois do passo 2.
7. Developer information: Developer name Lanternfield; developer email aht8am8p@mail.grokbot.com; website https://lanternfield.github.io/sheet-auditor/. Trader status: como o Pro é vendido, o estado adequado é Trader, o que torna obrigatória uma morada pública. Decide isto antes de submeter.
8. **Save**.

## 5. Store Listing

1. Abre o separador **Store Listing**.
2. Language: English. Application name: **Sheet Auditor**. Category: Tools/Productivity, conforme as opções disponíveis.
3. Short description e Detailed description: copiar de listing-copy.md.
4. Pricing: **Free of charge with paid features**.
5. Application icons: docs/assets/icon-32.png e docs/assets/icon-128.png.
6. Application card banner: docs/assets/banner-220x140.png.
7. Screenshots: pelo menos uma captura real do add-on no Sheets, de preferência 1280x800.
8. Terms of service: https://lanternfield.github.io/sheet-auditor/terms.html
9. Privacy policy: https://lanternfield.github.io/sheet-auditor/privacy.html
10. Support: https://lanternfield.github.io/sheet-auditor/#support
11. Report issue (opcional): https://github.com/lanternfield/sheet-auditor/issues
12. Distribution: All regions. Guarda como rascunho e, quando estiver tudo pronto, **Submit for review**.

## Faturação

A documentação da Google sobre o ecrã OAuth do Marketplace indica "In a Cloud project, enable billing" como pré-requisito. A Google também diz que, ao criar um projeto, pode ser necessário ativar a faturação. Por isso, o pedido pode surgir na criação do projeto, na configuração OAuth, ao ativar o Marketplace SDK ou ao submeter a ficha. Ativar a faturação pede normalmente um cartão.
