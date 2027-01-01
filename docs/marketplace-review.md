# Marketplace and OAuth review requirements

Research based on official documentation, 1 January 2027. The Google Auth Platform console showed script.container.ui as a sensitive scope, which corrects the earlier assumption in the other docs that both scopes were non-sensitive.

## A. OAuth verification for script.container.ui

- Sensitive scopes require review by Google. The review can take up to 10 days. Declare all scopes in Data Access and justify each sensitive scope and why a narrower one is not sufficient. A security assessment (CASA) is described for restricted scopes, not as a general requirement for sensitive scopes. [Sensitive scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification), [How Google evaluates Marketplace apps](https://knowledge.workspace.google.com/marketplace/evaluate-a-google-workspace-marketplace-app)
- **Demo video:** upload to YouTube as Unlisted. Show, in English, the OAuth consent flow, the correct app name on the consent screen, the browser address bar showing the OAuth client ID, and the feature enabled by each sensitive scope (here: opening the sidebar, running an audit and selecting a finding). [Sensitive scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification)
- Branding must be verified and published before data-access verification can be requested. [Brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)

### Domain ownership

- OAuth requires the top private domain to be added to Authorized domains and verified in Google Search Console by an owner of the Cloud project. [Brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)
- Search Console itself allows URL-prefix properties, including a path, and verifies them with an HTML meta tag in the page's head. [Verify your site ownership](https://support.google.com/webmasters/answer/9008080?hl=en)
- **However, Google's OAuth domain-verification guide says: "You must verify the Domain Property (DNS-level), rather than a 'URL prefix' or 'Site,' property."** Verification must be done by a Cloud project owner. [OAuth Domain Verification](https://support.google.com/cloud/answer/13804266?hl=en)
- Conclusion: a URL-prefix property on https://lanternfield.github.io/sheet-auditor/ with a meta tag can be verified in Search Console, but Google does not document it as sufficient for OAuth verification, and its OAuth troubleshooting guide explicitly rejects that method. github.io is a public suffix, so lanternfield.github.io is the top private domain, but a GitHub Pages user cannot add DNS TXT records to it. Expect that a custom domain with DNS control will be needed for OAuth verification. A custom domain usually costs money and needs approval first.

### Privacy policy

- Public HTML page, on the same domain as the homepage, linked from the OAuth consent screen and the homepage. The homepage must describe the app and link to privacy and (optional) terms.
- Must disclose how the app accesses, uses, stores or shares Google user data. [Brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)
- Google also asks for the privacy information to be prominently displayed in the app interface, kept current, hosted on a verified domain, and specific to the app (no template). The sidebar currently has no privacy link; add one before submitting for OAuth verification. [App Privacy Policy](https://support.google.com/cloud/answer/13806988?hl=en)
- The Marketplace listing also has a required privacy policy field. [Marketplace policies](https://developers.google.com/workspace/marketplace/terms/policies)

## B. Trader / non-trader status (DSA)

- **Trader:** a person acting for purposes relating to a trade, business, craft or profession, or for a trader. **Non-trader:** a person acting for non-professional purposes. [Marketplace SDK configuration](https://developers.google.com/workspace/marketplace/enable-configure-sdk)
- The Marketplace SDK documentation lists these developer fields:
  - Trader status.
  - Developer name: for a trader, the trading name or legal name.
  - Developer mailing address: required for traders, not collected for non-traders.
  - Developer website.
  - Developer email: required, but Google says it is **not included in the app listing**; it is used for Google to contact the developer and, in some cases, for Editor add-on reports.
  - Application website (optional).
  - The developer information section says these fields appear on the store listing, with the email as the stated exception. The Workspace-specific docs do not list a phone number field. [Marketplace SDK configuration](https://developers.google.com/workspace/marketplace/enable-configure-sdk)
- The Marketplace program policies also say a listing must not omit developer identity: the legal business name and physical business address, plus a dedicated, monitored business email for user contact. [Marketplace policies](https://developers.google.com/workspace/marketplace/terms/policies)
- EU DSA Article 30 requires platforms to collect a trader's name, address, telephone number and email address (and make certain information public). [DSA Article 30, unofficial copy](https://www.eu-digital-services-act.com/Digital_Services_Act_Article_30.html). Google's Chrome Web Store, as a separate Google platform, publishes the trader's legal name, address and phone number. This is analogous only; it does not establish the Workspace Marketplace fields. [Chrome Web Store trader FAQ](https://developer.chrome.com/docs/webstore/program-policies/trader-verification-faq)
- **Individual selling Pro through Polar:** the definition depends on the purpose of the activity, not on where payment happens. Google's Workspace docs do not mention an exception for external checkout. Selling a paid upgrade to earn income is normally a commercial activity, so **Trader** is the appropriate declaration.
- **Declaring Non-trader:** Google allows this option. The listing shows non-trader status, and Google does not collect a mailing address. Leaving the field unspecified shows "Trader status unspecified". [Marketplace SDK configuration](https://developers.google.com/workspace/marketplace/enable-configure-sdk). Google's Workspace docs do not state a specific penalty for an incorrect declaration, but the trader is legally responsible for accurate information, and a false non-trader declaration would mislead consumers about their consumer-protection rights.
- Conflict to resolve before submitting: publishing trader details may expose a personal address. A neutral business mailing address and contact email would preserve the Lanternfield-only public branding as far as possible.

## C. Publishing while OAuth verification is pending

- **No, not as an approved public listing.** If sensitive scopes are unverified, the Marketplace SDK allows saving a draft, but the app listing cannot be published. [Configure OAuth](https://developers.google.com/workspace/marketplace/configure-oauth-consent-screen)
- Google also says the App listing cannot be approved until OAuth verification is complete, and incomplete OAuth verification is a common reason for rejection. [Configure OAuth](https://developers.google.com/workspace/marketplace/configure-oauth-consent-screen), [App review](https://developers.google.com/workspace/marketplace/about-app-review)
- The two reviews can overlap to some extent: Google notes that some Marketplace publication steps can happen concurrently, for example creating a draft listing. Recommended order: save the Marketplace draft, complete OAuth verification, then submit the listing for review (or check the console for any error if submitting earlier).
- Without verification, sensitive-scope apps show an unverified-app warning and are limited to small test audiences (up to 100 users in the exceptions). [When verification is not needed](https://support.google.com/cloud/answer/13464323?hl=en)
