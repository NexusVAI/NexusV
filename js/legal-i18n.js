(function () {
  'use strict';

  if (!window.translations) return;

  const path = window.location.pathname || '';
  const isTerms = /terms\.html?$|\/terms\/?$/.test(path) || path.toLowerCase().includes('terms');
  const isPrivacy = /privacy\.html?$|\/privacy\/?$/.test(path) || path.toLowerCase().includes('privacy');
  if (!isTerms && !isPrivacy) return;

  const prefix = isTerms ? 'terms' : 'privacy';

  const enStrings = {
    terms: {
      page_title: 'Terms of Service | NexusV',
      heading: 'Terms of Service',
      category: 'Legal',
      effective: 'Last updated: 31 December 2026 · Effective: 31 December 2026',
      meta_description: 'NexusVAI Terms of Service, defining the rights and obligations of both parties, service scope, acceptable use, intellectual property, disclaimers, indemnification and dispute resolution.',
      content: `
            <p>These Terms of Service are a binding agreement between you and the individual who operates NexusVAI (“we” or “the operator”). They govern your use of NexusVAI (“the Service”).</p>

            <div class="legal-toc" aria-label="Table of contents">
                <p class="legal-toc-title">Contents</p>
                <ol>
                    <li><a href="#s1">Accepting these Terms</a></li>
                    <li><a href="#s2">Our services</a></li>
                    <li><a href="#s3">Your account</a></li>
                    <li><a href="#s4">Acceptable use</a></li>
                    <li><a href="#s5">Your representations and warranties</a></li>
                    <li><a href="#s6">Content and intellectual property</a></li>
                    <li><a href="#s7">API use and teams</a></li>
                    <li><a href="#s8">Payments, subscriptions and refunds</a></li>
                    <li><a href="#s9">Changes, suspension and termination</a></li>
                    <li><a href="#s10">Logs and records</a></li>
                    <li><a href="#s11">Disclaimers and limits on liability</a></li>
                    <li><a href="#s12">Indemnification</a></li>
                    <li><a href="#s13">Governing law and disputes</a></li>
                    <li><a href="#s14">Changes to these Terms</a></li>
                    <li><a href="#s15">Operator and contact details</a></li>
                </ol>
            </div>

            <h2 id="s1">1. Accepting these Terms</h2>
            <p>By registering, signing in or otherwise using the Service, you are deemed to have read, understood and accepted these Terms in full. If you disagree with any part, stop using the Service immediately.</p>
            <p><strong>Read these Terms carefully before you register, sign in or pay.</strong> Terms we highlight in bold, by underlining or by other reasonable means may limit or exclude our liability, increase your responsibilities or restrict your rights. Use the Service only once you fully understand these Terms.</p>

            <h2 id="s2">2. Our services</h2>
            <p>NexusVAI gives you access to third-party AI models through web chat, the Cancri Code desktop app and the public API. <strong>We only aggregate model access, forward requests, manage accounts, handle billing and provide technical support. We do not participate in training third-party models or manually review their outputs. We are not the creator or publisher of those outputs.</strong></p>
            <p>To forward your requests and maintain service quality, we may, as necessary, convert formats, adapt protocols, select routes, cache requests, run security checks, limit request rates, filter content and handle errors. The third-party model provider you select generates the final output.</p>
            <p><strong>We provide the Service “as is” and “as available”.</strong> To the fullest extent permitted by applicable law, we disclaim all express and implied warranties. These include merchantability, fitness for a particular purpose, non-infringement, continuous availability, error-free operation and full compatibility with any third-party service.</p>
            <p>We are not responsible for third-party model providers’ availability, output quality, accuracy, policy changes or technical interruptions. An individual maintains the Service with the technology and resources available. We offer no service level agreement (SLA) or guarantees about uptime or response times.</p>
            <p><strong>Availability.</strong> We offer the Service worldwide. Do not register or use the Service if your jurisdiction prohibits its use or if you are an individual or entity subject to sanctions.</p>
            <p><strong>Our brands.</strong> NexusVAI grew out of NexusV as an independent product line. NexusV focuses on single-player mods for GTA V. NexusVAI focuses on artificial general intelligence (AGI) research and AI services. Its products include the Cancri models and Cancri Code. Both brands share an operator and have distinct product goals, technical architectures and user bases.</p>

            <h2 id="s3">3. Your account</h2>
            <h3 id="s3-1">3.1 Registration and sign-in</h3>
            <p>Provide a valid email address that you can access. We use one-time email codes for registration and sign-in. After registering, you may set an optional password in Settings.</p>

            <h3 id="s3-2">3.2 Account security</h3>
            <p>You must safeguard your email account, sign-in codes and any password you set. You are fully responsible for all activity on your account. If you discover unauthorized use, <a href="#s15">contact us</a> immediately.</p>

            <h3 id="s3-3">3.3 One account per person</h3>
            <p>As a rule, each individual may register only one account. You may not register accounts in bulk or buy, sell, rent out, borrow, transfer or share accounts. We may immediately freeze or close accounts that violate these rules and reserve the right to pursue legal action.</p>
            <p>To use the API together, use <a href="#s7-2">teams</a>. Do not share accounts or API keys.</p>

            <h3 id="s3-4">3.4 Minimum age</h3>
            <p>The Service is not intended for children under 14. If you are under 14, do not register. If you learn that a child under 14 uses the Service, <a href="#s15">contact us</a> promptly. Once we verify this, we will close the account and handle the data under our <a href="privacy.html">Privacy Policy</a>.</p>

            <h2 id="s4">4. Acceptable use</h2>
            <p>When using the Service, you must not:</p>
            <ol>
                <li>Violate the laws or regulations of the People’s Republic of China or your jurisdiction.</li>
                <li>Violate export controls, economic sanctions, laws against money laundering or terrorist financing, or other applicable rules. Do not provide services to sanctioned countries, regions, entities or individuals.</li>
                <li>Generate, distribute or store illegal or harmful content, including content involving terrorism, violence, pornography, gambling, drugs, cults, ethnic hatred or false information.</li>
                <li>Infringe anyone’s copyrights, trademarks, patents, rights to their likeness, privacy, trade secrets or other lawful rights or interests.</li>
                <li>Access the website or desktop app using automated scripts, crawlers, bots or unofficial clients. This includes simulating web requests, scraping internal endpoints and reusing sign-in sessions. This restriction excludes programmatic calls to the public API with your own valid API key and third-party integrations listed in the <a href="/api/docs/">API documentation</a>.</li>
                <li>Evade, bypass, interfere with or disable access controls, quotas, verification codes, rate limits or security measures.</li>
                <li>Launch denial-of-service or injection attacks, probe for vulnerabilities, reverse engineer, decompile, disassemble or otherwise damage the Service.</li>
                <li>Register or use an account through deception, forgery or impersonation.</li>
                <li>Without authorization, use free quotas, subscription benefits, activation codes or API resources for commercial resale, secondary sales, mass distribution or paid services to others.</li>
                <li>Do anything that could harm the lawful rights or interests of the Service, other users or third parties.</li>
            </ol>
            <p><strong>We may act without prior notice if you violate these rules.</strong> Measures include warnings, rate limits, service downgrades, account freezes, termination of service, revocation of API keys and legal action.</p>

            <h2 id="s5">5. Your representations and warranties</h2>
            <p>By using the Service, you represent and warrant that:</p>
            <ol>
                <li>You have full legal capacity to act in civil matters or have consent from your guardian or legal representative.</li>
                <li>You have the rights or authorizations needed for all content you submit, upload or enter.</li>
                <li>The content you submit does not infringe any third party’s intellectual property, likeness rights, privacy, trade secrets or other lawful rights or interests.</li>
                <li>Your use complies with all applicable laws, regulations, rules, policies and industry standards.</li>
                <li>When using the API or a third-party model service, you will comply with the applicable upstream model provider’s usage policies, API terms, rate limits and acceptable use policies.</li>
                <li>You will not rely directly on outputs for professional decisions, including medical diagnoses, legal opinions, investments, tax planning or psychological counseling. You will independently verify outputs before using them.</li>
                <li>You will not use the Service for unlawful or harmful purposes, including fraud, harassment, defamation, hatred, discrimination, violence, terrorism, gambling, money laundering, tax evasion or evasion of regulation.</li>
            </ol>

            <h2 id="s6">6. Content and intellectual property</h2>
            <h3 id="s6-1">6.1 Your input</h3>
            <p>You or the original rights holder retain intellectual property and other lawful rights in text, images, files and other content you enter or upload. You must ensure your input is lawful and respects third-party rights. You authorize us and the third-party model provider you choose to process your input only as necessary to provide the Service. See our <a href="privacy.html">Privacy Policy</a>.</p>

            <h3 id="s6-2">6.2 Model output</h3>
            <p>The model provider’s terms determine who owns the rights in its outputs. We claim no ownership of those outputs. Our role is limited to providing technical access and processing requests as described in <a href="#s2">Section 2</a>. We do not assume the model provider’s responsibility for generating the output or liability for its final content. Follow the provider’s terms when using, copying or distributing output.</p>

            <h3 id="s6-3">6.3 Platform rights</h3>
            <p>The operator owns the copyright and other intellectual property in the website design, source code, interface, brand marks, domain names, documentation and similar materials. This excludes your input and model output. You need our written permission to copy, modify, distribute or commercially exploit these materials.</p>

            <h2 id="s7">7. API use and teams</h2>
            <h3 id="s7-1">7.1 Using the API</h3>
            <p>Our developer API supports common protocols, including OpenAI and Anthropic. You understand and agree that:</p>
            <ol>
                <li>We do not guarantee continuous or permanent access to any model. The model list, names, parameters, rates and multipliers may change at any time.</li>
                <li>Providers may retire models, impose rate limits, change policies or adjust prices at any time. Requests may fail, time out, return errors or be rejected.</li>
                <li>The <a href="/api/docs/">API documentation</a> defines our compatibility. We do not guarantee a complete match with the latest provider versions.</li>
                <li>Retries and timeout policies cannot guarantee success for every call.</li>
                <li>API keys use the prefix <code>cancri_sk_</code>. Only you may use your personal keys. Only the team member who created a team key may use it. <strong>Do not share, rent out or sell any key. Do not embed keys in public repositories or client applications.</strong></li>
                <li>The maximum number of active API keys an account may hold at one time is the limit published in the <a href="/api/console/keys/">API key console</a> at that time.</li>
                <li>We credit pay-as-you-go API top-ups to a separate wallet. The wallet balance and monthly Chat/IDE plan quotas are independent and cannot be used interchangeably.</li>
            </ol>

            <h3 id="s7-2">7.2 Teams</h3>
            <p>Teams let members pay for API calls from a shared balance. By using teams, you understand and agree to the following:</p>
            <ol>
                <li><strong>Administration and charges.</strong> The team creator is the administrator. The administrator manages invitations and membership. Administrators must send invitation links only to people they trust. All charges for members’ team keys come from the team balance. We do not refund charges because a member later leaves, is removed or disputes the charges.</li>
                <li><strong>Transfers.</strong> Administrators cannot transfer funds they add to the team balance back to a personal balance. When a team dissolves, we deduct outstanding debt and return the remainder to the administrator’s personal API balance. Team balances cannot be refunded through the original payment channel. <a href="#s8-3">Section 8.3</a> governs refund requests.</li>
                <li><strong>Agreements and disputes.</strong> Members make their own agreements on cost sharing, usage, membership, announcements and similar matters. They resolve related disputes among themselves. The operator has no contractual role or liability in those matters. We provide recorded usage and billing information only when required by law or when we consider it necessary.</li>
                <li><strong>Announcements.</strong> Team administrators publish announcements on their own behalf. They are responsible for the content and must ensure it is lawful.</li>
                <li><strong>Violations.</strong> If a member violates these Terms, we may take the measures in <a href="#s4">Section 4</a> and <a href="#s9">Section 9</a> against that member. Depending on the circumstances, we may also revoke the relevant team keys, limit team features or freeze the team balance.</li>
                <li><strong>Visibility.</strong> By joining, you acknowledge and agree that the administrator can see your full email address, active team key details and team key usage. Other members can see your team usage if the administrator enables sharing. See <a href="privacy.html#p5-3">Section 5.3 of the Privacy Policy</a>.</li>
            </ol>

            <h2 id="s8">8. Payments, subscriptions and refunds</h2>
            <h3 id="s8-1">8.1 Plans and billing</h3>
            <table>
                <thead><tr><th scope="col">Option</th><th scope="col">How it works</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Free</th><td>We offer free quotas, limited-time benefits and trial features at our discretion. We may change, suspend or withdraw them at any time and do not guarantee continued availability.</td></tr>
                    <tr><th scope="row">Go, Plus and Pro</th><td>Monthly Chat/IDE quotas reset each billing cycle. Unused quota generally does not carry over. Subscriptions do not renew automatically. Buy again manually when your plan expires.</td></tr>
                    <tr><th scope="row">Add-on packs</th><td>One-time purchases, when available.</td></tr>
                    <tr><th scope="row">API top-ups</th><td>Developers pay by usage from the separate API wallet described in <a href="#s7-1">Section 7.1</a>.</td></tr>
                </tbody>
            </table>
            <p>Once your plan quota runs out, pay-as-you-go charges may apply. The <a href="chat/pricing.html">purchase page (in Chinese)</a> sets the overage rules and discounts. Current plans, prices, quotas, model multipliers, overage rules and error codes are those published there, in the <a href="/api/docs/models/">model catalog</a> and in the <a href="/api/docs/">API documentation</a>.</p>

            <h3 id="s8-2">8.2 Payment and activation</h3>
            <p>We currently offer plans and API top-ups through the third-party activation-code sellers listed on the purchase page. Payment and delivery channels may change. The purchase page lists the current channels. We use no third-party payment platform SDK and do not receive your payment credentials.</p>
            <p>The seller’s rules govern orders, payment, invoices and after-sales support. We guarantee only that you can redeem and use the code in the Service. Resolve disputes with the seller directly.</p>
            <p><strong>Successful redemption activates the code, and the plan or API top-up takes effect immediately.</strong> Keep unused codes secure. If someone redeems a code after it leaks, we cannot reverse the redemption or replace the code. You can still redeem codes from earlier on-site orders as before. Those orders used QR payments that we verified manually.</p>

            <h3 id="s8-3">8.3 Refunds</h3>
            <p><strong>Activated plans, add-on packs and API top-ups are nonrefundable unless the law or these Terms provide otherwise.</strong> Payments mainly cover upstream model calls and operating costs. Model providers’ outages, rate limits or policy changes do not qualify for refunds. Neither do regional network restrictions or interruptions beyond our reasonable control.</p>
            <p>You may request a refund only in these two cases:</p>
            <ol>
                <li>You paid for an on-site order and have not claimed the activation code. For unredeemed codes bought from a third party, the seller’s after-sales rules apply.</li>
                <li>A major failure of our Service made your paid benefits unusable for <strong>more than 50% of the paid period</strong>. A major failure means the core access points under our control were completely unavailable during the same continuous period, as confirmed by our logs.</li>
            </ol>
            <p>Send refund requests to an <a href="#s15">email address in Section 15</a>. The operator independently determines from the logs whether a major failure occurred.</p>

            <h2 id="s9">9. Changes, suspension and termination</h2>
            <p>We have sole discretion to accept registrations, continue serving specific users, allow or restrict access to a model, or restrict access by region or IP address category.</p>
            <p>We may also take the following actions without liability to you for breach of contract:</p>
            <ul>
                <li>Add, change, suspend or end any feature at any time for business reasons.</li>
                <li>Change available models, billing methods or API protocols in response to changes in model providers’ policies.</li>
                <li>Freeze, restrict or close accounts in violation as needed for legal compliance, security audits or abuse prevention.</li>
                <li>Suspend service due to force majeure, provider failures, network outages, government action, cyberattacks, computer viruses, power or equipment failures, communication outages or other causes beyond our reasonable control.</li>
            </ul>
            <p><strong>Security and abuse prevention.</strong> We may investigate unusual requests, large-scale token consumption, resale through intermediaries, bot activity and suspected unlawful or prohibited content. We may require additional identity information. When necessary, we may suspend, restrict or end service, freeze or close accounts, or revoke API keys without prior notice.</p>
            <p><strong>Filtering.</strong> We may block, filter or refuse to process requests, inputs or outputs we suspect violate laws or rules. To the extent permitted by applicable law, we are not liable for outages or losses caused by filtering, blocking or incorrect decisions.</p>
            <p><strong>Unused balances.</strong> If we freeze or close your account for violating these Terms, we may also freeze unused subscription quotas, add-on balances and API wallet balances without refund. Mandatory legal exceptions apply.</p>

            <h2 id="s10">10. Logs and records</h2>
            <p>We may keep the records needed to secure the Service, prevent abuse, meet legal obligations and resolve disputes. Examples include:</p>
            <table>
                <thead><tr><th scope="col">Category</th><th scope="col">Records</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Requests</th><td>Time, request ID, user ID, model name, endpoint, input and output token counts, and error logs.</td></tr>
                    <tr><th scope="row">Billing</th><td>Charges and payment verification records.</td></tr>
                    <tr><th scope="row">Security</th><td>IP address, User-Agent, device identification data and records of account bans and actions on violations.</td></tr>
                </tbody>
            </table>
            <p>Our <a href="privacy.html">Privacy Policy</a> and applicable laws and regulations govern retention, use and deletion. You acknowledge that we may rely on these records to address abuse, disputes and compliance matters.</p>

            <h2 id="s11">11. Disclaimers and limits on liability</h2>
            <h3 id="s11-1">11.1 Relying on outputs</h3>
            <p>You understand and agree that AI outputs may contain factual errors, omissions, outdated information, bias, false statements or invented citations and sources. They may infringe third-party rights or violate local laws or regulations. Outputs do not constitute professional advice, including medical, legal, financial, tax or psychological advice. Verify their reliability independently. You bear the risk of decisions you base on them.</p>

            <h3 id="s11-2">11.2 Limits on liability</h3>
            <p><strong>To the fullest extent permitted by applicable law, we exclude liability for indirect, incidental, special, punitive or consequential damages arising from use of the Service, inability to use it or reliance on outputs. Examples include lost profits, data loss, loss of goodwill, business interruption and the cost of substitute services.</strong></p>
            <p><strong>We are not liable if we cannot provide the Service due to force majeure, upstream outages, changes in third-party model providers’ policies, network restrictions, government action, cyberattacks, computer viruses, power or equipment failures, communication outages or other causes beyond our reasonable control.</strong></p>
            <p><strong>To the fullest extent permitted by applicable law, the operator’s total liability for the Service is capped at the fees you actually paid the operator for it. Only fees paid in the 12 months before the event giving rise to the claim count. If you paid nothing during that period, the cap is CNY 100 (¥100). The foregoing is your sole and exclusive remedy for related disputes.</strong></p>
            <p><strong>This section does not apply to personal injury caused by our intentional misconduct or gross negligence, or to liability that mandatory law prohibits us from excluding.</strong></p>

            <h2 id="s12">12. Indemnification</h2>
            <p>If your breach of these Terms, applicable laws or regulations, or third-party terms of service, or your infringement of a third party’s lawful rights or interests, causes loss to the operator or any of the operator’s affiliates, employees, agents or partners, you must fully indemnify each affected party and hold the operator harmless. Losses include claims, penalties, investigations, litigation, arbitration, legal fees and investigation costs.</p>
            <p>If your violation leads a third party to assert rights, impose penalties or bring claims against the operator, you must actively cooperate with the investigation. You must cover all reasonable costs the operator incurs as a result. Third parties include regulators, copyright holders and model providers.</p>

            <h2 id="s13">13. Governing law and disputes</h2>
            <p><strong>Governing law.</strong> The laws and regulations of mainland China (People’s Republic of China) govern the formation, effectiveness, interpretation and performance of these Terms and dispute resolution. This excludes the laws of the Hong Kong and Macao Special Administrative Regions and Taiwan.</p>
            <p><strong>Disputes.</strong> Both parties must first try to resolve any dispute arising out of or relating to these Terms through amicable negotiation. If talks fail, either party may sue in the people’s court with jurisdiction at the operator’s principal place of business.</p>
            <p><strong>Severability and survival.</strong> If a provision is found to be invalid, unlawful or unenforceable, it will be modified or excluded only to the minimum extent necessary. The rest remains effective and binding on both parties. Provisions including disclaimers, liability limits, indemnification, intellectual property, governing law and dispute resolution survive termination of the Service.</p>
            <p><strong>Entire agreement and assignment.</strong> These Terms are the entire agreement between the parties about the Service and replace all prior oral and written agreements. You need the operator’s written consent to assign your rights or obligations. The operator may assign its rights and obligations together.</p>

            <h2 id="s14">14. Changes to these Terms</h2>
            <p>We may revise these Terms. Revisions take effect when posted on this page, as of the “Last updated” date. We may notify you by site announcement, a message on the Service or email to your registered address. Continued use means you accept the revisions. If you disagree, stop using the Service.</p>

            <h2 id="s15">15. Operator and contact details</h2>
            <p>An individual operates and maintains the Service. The operator does not enter into these Terms on behalf of a company or other commercial entity.</p>
            <ul>
                <li><strong>Email:</strong> <a href="mailto:nexusvai@139.com">nexusvai@139.com</a> or <a href="mailto:nexusvai@foxmail.com">nexusvai@foxmail.com</a></li>
                <li><strong>GitHub profile:</strong> <a href="https://github.com/NexusVAI" target="_blank" rel="noopener">github.com/NexusVAI</a></li>
                <li><strong>X (Twitter):</strong> <a href="https://x.com/NexusVAI" target="_blank" rel="noopener">@NexusVAI</a></li>
                <li><strong>Website:</strong> <a href="https://www.nexusvai.xyz/" target="_blank" rel="noopener">www.nexusvai.xyz</a></li>
            </ul>
            <p>Do not send API keys, verification codes, ID numbers or other sensitive information by email or GitHub Issues. We handle requests within a reasonable time, without a fixed response deadline.</p>

            <p class="legal-footer-note"><strong>The Chinese version of these Terms is authoritative and prevails over any conflicting translation.</strong></p>
      `.trim()
    },
    privacy: {
      page_title: 'Privacy Policy | NexusV',
      heading: 'Privacy Policy',
      category: 'Legal',
      effective: 'Last updated: 31 December 2026 · Effective: 31 December 2026',
      meta_description: 'NexusVAI Privacy Policy, explaining how we collect, use, share, transfer internationally and protect your personal information, and stating your rights and choices.',
      content: `
            <p class="legal-summary">When you chat, generate content or call the API, we send your input to the third-party model provider you choose. The provider may be outside mainland China. <strong>Providing the Service requires us to process some of your information and transfer it outside mainland China.</strong> Read and understand this Policy before using the Service.</p>

            <div class="legal-toc" aria-label="Table of contents">
                <p class="legal-toc-title">Contents</p>
                <ol>
                    <li><a href="#p1">Scope</a></li>
                    <li><a href="#p2">Definitions</a></li>
                    <li><a href="#p3">Information we collect</a></li>
                    <li><a href="#p4">How and why we use information</a></li>
                    <li><a href="#p5">Who receives information</a></li>
                    <li><a href="#p6">Retention and security</a></li>
                    <li><a href="#p7">Cookies and local storage</a></li>
                    <li><a href="#p8">Cross-border transfers</a></li>
                    <li><a href="#p9">Children and teens</a></li>
                    <li><a href="#p10">Your rights</a></li>
                    <li><a href="#p11">Changes to this Policy</a></li>
                    <li><a href="#p12">Operator and contact details</a></li>
                </ol>
            </div>

            <h2 id="p1">1. Scope</h2>
            <p>This Privacy Policy covers all products and services NexusVAI (“we”) offers through our website, desktop app, public API and related features (“the Service”). This Policy and our <a href="terms.html">Terms of Service</a> govern your use of the Service. By using the Service, you are deemed to have read, understood and agreed to this Policy.</p>

            <h2 id="p2">2. Definitions</h2>
            <ul>
                <li><strong>Personal information</strong> is information recorded electronically or otherwise about an identified or identifiable individual. It excludes anonymized information.</li>
                <li><strong>Sensitive personal information</strong> is personal information whose disclosure or unlawful use is likely to harm a person’s dignity or endanger their safety or property. Examples include biometrics, religious beliefs, specific identities, health and medical information, financial accounts and location history.</li>
                <li><strong>Processing</strong> includes collecting, storing, using, transforming, transmitting, sharing, publishing and deleting personal information.</li>
                <li>A <strong>controller</strong> is an organization or individual who independently decides why and how to process personal information.</li>
                <li>A <strong>processor</strong> is an organization or individual who processes personal information on a controller’s behalf and follows its instructions.</li>
                <li><strong>Third-party service providers</strong> are independent parties that provide us with AI models, cloud computing, databases, email, human verification or similar services.</li>
                <li><strong>Model providers</strong> are upstream third parties that supply the underlying large language models or multimodal generation services.</li>
            </ul>

            <h2 id="p3">3. Information we collect</h2>
            <p>We collect the information necessary to provide the Service and, where you make an additional choice, the information described for that purpose below.</p>

            <h3 id="p3-1">3.1 Information you provide</h3>
            <table>
                <thead><tr><th scope="col">Category</th><th scope="col">What we collect</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Account</th><td>Your email address and, if you set a password, a salted hash used to verify it. We primarily use one-time email codes for registration and sign-in.</td></tr>
                    <tr><th scope="row">Payments and codes</th><td>When you redeem an activation code bought from a third party, we receive the code, redemption time, account and face value. We do not receive the payment details you give the seller. For earlier on-site orders, we keep the email and QQ or WeChat ID you provided for manual payment verification.</td></tr>
                    <tr><th scope="row">Chat and generation</th><td>Text, images, files and prompts you submit for chat, image or video generation, file analysis and similar features. We also collect the model, parameters and settings you choose. If you use profiles, projects or memory, we may include relevant details and file excerpts in the context sent with your model request.</td></tr>
                    <tr><th scope="row">Voice input</th><td>We do not access your microphone unless you start voice input and grant microphone access. Depending on your browser, speech recognition may run through the browser or we may send your recording to a transcription provider to convert it to text.</td></tr>
                    <tr><th scope="row">Feedback and appeals</th><td>Bug reports, feature suggestions, appeal materials, reviews and other feedback you submit.</td></tr>
                    <tr><th scope="row">Teams</th><td>If you create or join a team, we process the team name, membership, roles, join times, announcements and team key usage records for team features and billing. <a href="#p5-3">Section 5.3</a> explains who can see them.</td></tr>
                </tbody>
            </table>
            <p><strong>Model improvement.</strong> You can choose in Settings whether to allow your conversations to be used to improve Cancri models. This optional use goes beyond the basic Service. The setting is on by default and also covers requests and responses using your personal API key.</p>
            <p>You can turn it off at any time. We will still save new conversations for you to view and mark them for exclusion from training. While the setting is on, do not submit other people’s personal information or information you must keep confidential. <a href="#p5-4">Section 5.4</a> explains how this setting affects failure diagnostics.</p>
            <p><strong>Memory.</strong> Memory is on by default. When it is on, a model extracts a few lasting details from your chats, such as how to address you, your preferences and common settings. We save them to give more consistent answers in later chats. In Settings, you can view or delete individual memories or turn memory off. Turning it off stops automatic extraction of new memories.</p>

            <h3 id="p3-2">3.2 Information we collect automatically</h3>
            <table>
                <thead><tr><th scope="col">Category</th><th scope="col">What we collect and when</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Device and network</th><td>IP address, User-Agent, browser type, operating system, screen resolution, time zone and language preference.</td></tr>
                    <tr><th scope="row">Usage and server logs</th><td>For each request: model ID, time, request ID, input and output token counts, charges if applicable, session metadata, response status, IP address, User-Agent and error logs.</td></tr>
                    <tr><th scope="row">Client diagnostics</th><td>Your browser temporarily keeps information about up to 10 recent network requests in memory. If you agree to diagnostics, it may send us the page URL, browser and viewport information, error message and stack trace, a browser identifier, and recent request URLs, methods, status codes, times and durations. These request records exclude request and response bodies. We use them to diagnose and fix errors. If you decline, we do not send error reports. Whether you accept or decline, we may record your choice, browser identifier, IP address, User-Agent and, if signed in, your account ID.</td></tr>
                    <tr><th scope="row">Device identification</th><td>After sign-in we may collect Canvas, WebGL and Audio fingerprints, WebRTC IP addresses, fonts, screen data, time zone, navigator data, hardware concurrency, device memory and similar signals. We use them to generate an irreversible device identifier.</td></tr>
                    <tr><th scope="row">Human verification</th><td>We may require third-party verification at sign-up or sign-in. The provider returns only the result. This check is not used for cross-site ad tracking.</td></tr>
                </tbody>
            </table>
            <p><strong>Device identification.</strong> We may identify devices to detect abuse by multiple accounts on one device and protect network and account security. We do this under the security and personal information protection obligations of China’s Cybersecurity Law and Personal Information Protection Law.</p>
            <p>We use device identification data only for fraud prevention and account security, not for advertising, profiling or personalized recommendations. We send the device fingerprint to our own service. When your browser checks its network addresses using WebRTC, a third-party network discovery service may receive your IP address. A browser normally reports once every 24 hours. Failures are silent and do not interrupt the Service. For security reasons, you generally cannot turn this off. If you disagree, stop using the Service.</p>

            <h3 id="p3-3">3.3 Information we do not actively collect</h3>
            <p>We do not actively collect precise location, contacts, photo libraries, camera data, biometrics, ID numbers, bank card numbers or payment passwords.</p>
            <p>You pay through third-party activation code sellers. Earlier on-site orders used QR payments with manual verification. We use no third-party payment platform SDK and do not receive your payment credentials.</p>

            <h3 id="p3-4">3.4 Separate consent</h3>
            <p>China’s Personal Information Protection Law requires your separate, informed consent to the activities below. When you read this Policy and click “Agree”, we treat that as separate consent to each item:</p>
            <ol>
                <li><strong>Model providers.</strong> We forward your input, prompts, files and context in real time to the provider you choose for chat or generation.</li>
                <li><strong>Cross-border transfers.</strong> We may transfer that information for processing outside mainland China, including to jurisdictions where model and infrastructure providers operate.</li>
                <li><strong>Device identification.</strong> After sign-in, we may collect and process device identification data for account security and fraud prevention.</li>
                <li><strong>Model improvement.</strong> When you enable model improvement in Settings, you allow us to use your conversations to improve Cancri models. Leaving the default setting on counts as consent.</li>
                <li><strong>Client diagnostics.</strong> We send error reports only after you expressly agree in the diagnostics prompt or its preferences. <a href="#p3-2">Section 3.2</a> explains how we record your choice.</li>
                <li><strong>Content safety review.</strong> For Claude models, we send only the text of your first message in each new chat to the review model provider for a safety decision. If that first message contains only images, we send them to a text recognition provider to extract the text. See <a href="#p5-4">Section 5.4</a>.</li>
                <li><strong>Team members.</strong> When you join a team through an invitation link, you agree to share the information specified for each recipient in <a href="#p5-3">Section 5.3</a> with the team administrator and other members.</li>
            </ol>
            <p>If you disagree with any item, do not use the relevant feature or the Service. Exercise your right to deletion under <a href="#p10">Section 10</a>.</p>

            <h2 id="p4">4. How and why we use information</h2>
            <p>We process personal information only for these purposes:</p>
            <table>
                <thead><tr><th scope="col">Purpose</th><th scope="col">How we use information</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Accounts</th><td>Register and sign you in, verify your identity and secure your account.</td></tr>
                    <tr><th scope="row">Core features</th><td>Provide core features such as chat, text, image and video generation, file analysis and public API access. Forward your input to your chosen model provider.</td></tr>
                    <tr><th scope="row">Billing</th><td>Calculate charges, manage quotas and track usage for plans, add-on packs and API wallets.</td></tr>
                    <tr><th scope="row">Safety</th><td>Detect unusual sign-ins, artificial traffic, automated abuse and cyberattacks. Run the security scans and content filters required by law to protect the Service and all users.</td></tr>
                    <tr><th scope="row">Analysis</th><td>Use de-identified, aggregated data for service statistics, model evaluation and product improvements.</td></tr>
                    <tr><th scope="row">Cancri models</th><td>Use conversations to improve models within the consent you give under <a href="#p3-1">Section 3.1</a>.</td></tr>
                    <tr><th scope="row">Support</th><td>Handle orders, appeals and support requests, and send service notices.</td></tr>
                    <tr><th scope="row">Compliance</th><td>Comply with laws, regulations and regulatory requirements, and cooperate with lawful investigations.</td></tr>
                </tbody>
            </table>

            <h3 id="p4-1">4.1 Legal bases for processing</h3>
            <p>We rely mainly on the following legal bases:</p>
            <table>
                <thead><tr><th scope="col">Basis</th><th scope="col">When it applies</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Your consent</th><td>Examples include cross-border transfers, model improvement, client diagnostics and marketing communications, if any.</td></tr>
                    <tr><th scope="row">Performing our contract</th><td>Processing necessary for registration, sign-in, chat, generation, API access, billing and quota management.</td></tr>
                    <tr><th scope="row">Legal duties</th><td>Processing necessary for network security, safety precautions, fraud prevention, content safety, cooperation with law enforcement and regulatory investigations, and log retention.</td></tr>
                    <tr><th scope="row">Emergencies</th><td>In extreme emergencies, processing necessary to respond to a public health crisis or protect a person’s life, health or property.</td></tr>
                </tbody>
            </table>

            <h2 id="p5">5. Who receives information</h2>
            <h3 id="p5-1">5.1 Model providers</h3>
            <p>For chat and generation, we relay your input, including text, images, files and prompts, in real time to the model provider you select. Depending on the model, the provider may be in or outside mainland China. The <a href="/api/docs/models/">model catalog</a> shows the current models, brands and providers.</p>
            <p>Each provider acts as an independent controller under its own current privacy policy and terms. Our role in this exchange is limited to relaying data between you and the provider. We do not control subsequent processing or bear direct responsibility for how the provider handles your data. We do not endorse or guarantee how providers process data.</p>

            <h3 id="p5-2">5.2 Infrastructure and communications providers</h3>
            <p>For speech recognition and transcription, see <a href="#p3-1">Section 3.1</a>. For third-party network address discovery using WebRTC, see <a href="#p3-2">Section 3.2</a>.</p>
            <p>The service providers listed below act as our processors. They may process your information only on our instructions, under our agreements and for the agreed purposes. The providers may change.</p>
            <table>
                <thead><tr><th scope="col">Provider</th><th scope="col">Purpose</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Cloud, content delivery and edge networks</th><td>Host access points, stream responses and provide basic security.</td></tr>
                    <tr><th scope="row">Managed databases</th><td>Store account, session, billing, usage and other service data.</td></tr>
                    <tr><th scope="row">Email</th><td>Send verification codes, notices and operational emails.</td></tr>
                    <tr><th scope="row">Human verification</th><td>Run sign-in security checks.</td></tr>
                    <tr><th scope="row">Code issuers and sellers, if applicable</th><td>Deliver third-party activation codes and verify redemption.</td></tr>
                </tbody>
            </table>

            <h3 id="p5-3">5.3 What your team can see</h3>
            <p>Users create and manage teams. When you join, the following visibility rules apply:</p>
            <table>
                <thead><tr><th scope="col">Who</th><th scope="col">Information shared</th></tr></thead>
                <tbody>
                    <tr><th scope="row">All team members</th><td>Your member ID, display name, role and join date. If you have not set a display name, we show a partially masked email prefix.</td></tr>
                    <tr><th scope="row">Administrator</th><td>Your full email address. For each active team key you created: name, prefix, creation and last use times, and call count. For your team keys: daily requests, token counts and charges.</td></tr>
                </tbody>
            </table>
            <p>The team usage view covers the most recent 30 days. Other members can see your team usage only if the administrator enables sharing.</p>
            <p>We do not show your personal API keys, personal balance, personal key usage or conversation content to the team.</p>
            <p>If you leave or are removed, you no longer appear on the member list. We keep usage from your team keys during membership as team billing records. The administrator can still see these records.</p>
            <p>Administrators are independent users responsible for their subsequent use of this information. Join only teams you trust.</p>

            <h3 id="p5-4">5.4 Content safety review and failure diagnostics</h3>
            <p>NexusVAI reviews the first message of each new Claude conversation to block dangerous requests before they reach the model provider. We use a large language model provided by Shanghai AI Laboratory through its API. <strong>This check is mandatory for every account and cannot be turned off.</strong> If you do not want your first message reviewed, do not use Claude models.</p>
            <p><strong>What we send.</strong> We send only the text of your first message in each new conversation for review. We exclude system prompts, earlier replies, file attachments, tool results and images sent with text. We do not attach identifiers such as your account ID, email or IP address.</p>
            <p><strong>Images without text.</strong> If your first message contains images only, with no text, we send them to DeepSeek’s text recognition API. The review model provider receives only the extracted text, not the images. We do not save images or extracted text for review. We cannot mask sensitive details before recognition. Keep passwords, identity documents and other people’s personal information out of images.</p>
            <p><strong>Before review.</strong> We automatically mask common formats of keys, tokens, cookies, authorization headers, email addresses, mobile numbers, ID numbers and bank card numbers in text. For long messages, we send only the portions needed for a decision. Masking can miss sensitive data. Do not put passwords, keys or others’ personal information in prompts.</p>
            <p><strong>Decision.</strong> Our gateway outside mainland China (<a href="#p8">Section 8</a>) sends the text to Shanghai AI Laboratory’s API and receives the result. The sole purpose is to check for violations of laws, regulations, our <a href="terms.html">Terms of Service</a> or the model provider’s usage policies. We do not use results for ads or profiling. The review provider’s terms govern its processing of the text.</p>
            <p><strong>Review records.</strong> When we block a request, we record the time, model and result for security and account actions under <a href="#p4">Section 4</a>. We also log the review outcome and timing and, where relevant, text-recognition status and counts. These review records and logs exclude the submitted text and images.</p>
            <p><strong>Failure diagnostic records have a seven-day retention period.</strong> If first-message review blocks a request or cannot complete, the diagnostic record excludes the request body. For other failures, we may retain request or error content only when the account or API key holder’s model improvement setting is on. We mask recognized credentials, but other personal information may remain. This setting is on by default and can be turned off in Settings.</p>

            <h3 id="p5-5">5.5 Other disclosures</h3>
            <p>Beyond the cases above, we disclose personal information only:</p>
            <ul>
                <li>To comply with applicable laws, regulations, court orders or administrative requirements, or to assist lawful investigations by government authorities.</li>
                <li>When necessary to protect personal safety, property or other lawful rights and interests of the Service, users or third parties.</li>
                <li>In a merger, acquisition, asset restructuring or similar circumstance, if the transferee continues to meet personal information protection obligations at least as protective as this Policy.</li>
            </ul>
            <p>Outside these circumstances, we do not sell, rent or otherwise provide personal information to third parties. We do not sell your chat history or personal information for advertising or marketing.</p>

            <h2 id="p6">6. Retention and security</h2>
            <h3 id="p6-1">6.1 Where and how long we keep data</h3>
            <table>
                <thead><tr><th scope="col">Data</th><th scope="col">Retention and deletion</th></tr></thead>
                <tbody>
                    <tr><th scope="row">Account</th><td>We keep account information until you close your account. We then delete or anonymize it within the period required by law.</td></tr>
                    <tr><th scope="row">Chat history</th><td>We store chats in a managed database. You can delete individual chats from your conversation list. We remove them from the active database as soon as possible. If backups, audits or legal requirements delay deletion, we delete or anonymize them within the shortest reasonable time needed. We also delete chats through the account closure process.</td></tr>
                    <tr><th scope="row">Usage and billing</th><td>At least the minimum period required by applicable laws and regulations.</td></tr>
                    <tr><th scope="row">Server logs</th><td>A reasonable period for security audits, abuse prevention and disputes. We then delete or anonymize logs on a rolling basis. For failure diagnostics, see <a href="#p5-4">Section 5.4</a>.</td></tr>
                    <tr><th scope="row">Client error reports</th><td>We delete logs on a rolling basis after identifying and fixing the problem. We do not keep them long term.</td></tr>
                    <tr><th scope="row">Device identification</th><td>As long as needed for account security and fraud prevention. We unlink this data from your account after closure.</td></tr>
                    <tr><th scope="row">Review and model-side blocks</th><td>We retain applicable safety-block records, including the time, model and result, for the life of your account to review appeals and count qualifying violations. A block based on text recognized in an image, missing text or an unavailable review service does not count as a violation.</td></tr>
                    <tr><th scope="row">Backups</th><td>Backups expire under the managed database provider’s rolling backup policy.</td></tr>
                </tbody>
            </table>

            <h3 id="p6-2">6.2 Security measures</h3>
            <p>We use standard industry safeguards, including encrypted communications, authentication, access controls, rate limits and anomaly detection. Measures may change as risks evolve. No online service is completely secure.</p>
            <p>After confirming the impact of a data security incident, we will notify affected users by site announcement or email to their registered address. We will take reasonable steps to reduce the impact.</p>

            <h2 id="p7">7. Cookies and local storage</h2>
            <p>We use your browser’s <code>localStorage</code> and <code>sessionStorage</code> for:</p>
            <ul>
                <li><strong>Sign-in:</strong> Access and refresh tokens.</li>
                <li><strong>Preferences:</strong> Theme, interface state and recently used models.</li>
                <li><strong>Language:</strong> We use your chosen language when available. Otherwise, we may check the country or region associated with your IP address through Cloudflare’s <code>/cdn-cgi/trace</code> on our domain. We store the selected language, manual-choice flag and automatically selected language with its timestamp in <code>localStorage</code>. We reuse the automatic choice for 24 hours and use your browser language if the lookup fails.</li>
                <li><strong>Consent and IDs:</strong> Your diagnostics choice, browser identifier, device identifier and a flag that limits fingerprint reporting frequency.</li>
                <li><strong>Chats and drafts:</strong> We cache up to 100 chat summaries in <code>localStorage</code>. A title may contain the first 20 characters of your message. We temporarily save unsent draft text and the associated account and chat IDs in <code>sessionStorage</code>.</li>
                <li><strong>Profiles and projects:</strong> We may save your name, profession, custom instructions, project information, associated chat IDs, file details and up to 32,000 characters of text from each supported project source file in <code>localStorage</code>.</li>
                <li><strong>API keys:</strong> The API key console displays a new key when you create it. Older interfaces may temporarily store the most recently generated key in <code>sessionStorage</code> for the current tab.</li>
                <li><strong>Team invitations:</strong> When you open an invitation link, we may store the invitation code and time in <code>localStorage</code>. We use the saved code for up to seven days and clear it when you join or decline.</li>
            </ul>
            <p>We do not use third-party tracking cookies or participate in cross-site ad tracking. The human verification provider may set its own cookies to maintain a verification session. It does not use them for profiling or ads.</p>
            <p>You can disable cookies or clear local storage in your browser settings. Disabling cookies or storage may sign you out or make some features unavailable.</p>

            <h2 id="p8">8. Cross-border transfers</h2>
            <p><strong>Cross-border transfers are necessary to provide the Service.</strong> We may store or process service data and network traffic outside mainland China. When you select an overseas provider, we transfer your input, prompts, files and context in real time to servers where that service operates. The overseas recipient processes the data.</p>
            <p>Transfers are limited to your chosen model calls, generation services and necessary technical support. Recipients are the relevant model providers and the infrastructure providers in <a href="#p5-2">Section 5.2</a>. The processing methods are real-time forwarding, temporary processing and storage under each provider’s applicable policy.</p>
            <p>We treat continued use of the Service after reading this Policy as your fully informed consent to these transfers. If you disagree, do not use the Service. Exercise your right to deletion under <a href="#p10">Section 10</a>.</p>
            <p>If the volume of personal information transferred reaches a statutory reporting or filing threshold, we will take one of these steps as required by law:</p>
            <ul>
                <li>Apply to the national cyberspace authority for a data export security assessment.</li>
                <li>Sign and file a standard contract for cross-border transfers of personal information (SCC).</li>
                <li>Obtain certification.</li>
            </ul>
            <p>We will continue to meet applicable legal and regulatory requirements.</p>

            <h2 id="p9">9. Children and teens</h2>
            <p>The Service is not intended for children under 14. If you are under 14, do not register. If you learn that a child under 14 uses the Service, <a href="#p12">contact us</a>. Once we verify this, we will delete the account and related data. If you are 14 or older but under 18, we recommend reading this Policy with a guardian.</p>

            <h2 id="p10">10. Your rights</h2>
            <ul>
                <li><strong>Access.</strong> Sign in and open your conversation list to view your chat history.</li>
                <li><strong>Correction.</strong> <a href="#p12">Contact us</a> to change your email address. We process the request after verifying your identity.</li>
                <li><strong>Deletion.</strong> Delete individual chats or request account closure. We will delete or anonymize your data within a reasonable time after verification. We retain legally required records for the statutory minimum period and cannot delete them immediately. These include transaction and billing records, audit logs and law enforcement investigation materials.</li>
                <li><strong>Copy and portability.</strong> You can request a copy of your personal information.</li>
                <li><strong>Withdrawal of consent.</strong> You can turn off model improvement or memory at any time in Settings. To reset your diagnostics choice, clear this site’s stored data in your browser and choose again when prompted. Clearing the browser setting does not delete a consent record already saved on our servers. Leaving a team stops us from showing it new information about you.</li>
                <li><strong>Complaints.</strong> If you believe we have violated this Policy or applicable law, you can complain to us or a regulator.</li>
            </ul>
            <p>Exercising these rights is usually free. For clearly unfounded or excessively repetitive requests, or those involving substantial technical costs, we may decline the request or charge a reasonable fee to cover costs. We will explain how we calculate fees when we accept the request.</p>

            <h2 id="p11">11. Changes to this Policy</h2>
            <p>We may revise this Policy. Revisions take effect when posted on this page, as of the “Last updated” date. We may notify you by site announcement, a message on the Service or email to your registered address. Continued use means you accept the revisions. If you disagree, stop using the Service and exercise your right to deletion under <a href="#p10">Section 10</a>.</p>

            <h2 id="p12">12. Operator and contact details</h2>
            <p>An individual operates and maintains the Service. Contact us with questions, suggestions or complaints about this Policy or our handling of personal information, or to reach our privacy contact.</p>
            <ul>
                <li><strong>Email, including privacy matters:</strong> <a href="mailto:nexusvai@139.com">nexusvai@139.com</a>. For privacy requests, include “个人信息保护” (Personal information protection) in your message.</li>
                <li><strong>Backup email:</strong> <a href="mailto:nexusvai@foxmail.com">nexusvai@foxmail.com</a></li>
                <li><strong>GitHub profile:</strong> <a href="https://github.com/NexusVAI" target="_blank" rel="noopener">github.com/NexusVAI</a>. Send privacy requests by email.</li>
                <li><strong>X (Twitter):</strong> <a href="https://x.com/NexusVAI" target="_blank" rel="noopener">@NexusVAI</a></li>
                <li><strong>Website:</strong> <a href="https://www.nexusvai.xyz/" target="_blank" rel="noopener">www.nexusvai.xyz</a></li>
            </ul>
            <p>We will respond within a reasonable time after receiving your request, without a fixed deadline.</p>

            <p class="legal-footer-note"><strong>The Chinese version of this Policy is authoritative. It prevails over any conflicting translation.</strong></p>
      `.trim()
    }
  };

  // Capture the original Chinese content so switching back to Chinese still works.
  function captureZhText(key, el) {
    if (!el) return;
    if (!window.translations.zh) window.translations.zh = {};
    const value = el.textContent.trim();
    if (value) window.translations.zh[key] = value;
    el.setAttribute('data-i18n', key);
  }

  function captureZhHtml(key, el) {
    if (!el) return;
    if (!window.translations.zh) window.translations.zh = {};
    const value = el.innerHTML.trim();
    if (value) window.translations.zh[key] = value;
    el.setAttribute('data-i18n-html', key);
  }

  function captureZhAttr(key, el, attr) {
    if (!el) return;
    if (!window.translations.zh) window.translations.zh = {};
    const value = el.getAttribute(attr) || '';
    if (value) window.translations.zh[key] = value;
    el.setAttribute('data-i18n-content', key);
  }

  const strings = enStrings[prefix];
  if (strings) {
    if (!window.translations.en) window.translations.en = {};
    Object.keys(strings).forEach(function (key) {
      window.translations.en[prefix + '.' + key] = strings[key];
    });
  }

  // Title
  const titleEl = document.querySelector('title');
  if (titleEl) captureZhText(prefix + '.page_title', titleEl);

  // OG title (same key as the page title)
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) captureZhAttr(prefix + '.page_title', ogTitle, 'content');

  // H1 heading
  const h1El = document.querySelector('.legal-title');
  if (h1El) captureZhText(prefix + '.heading', h1El);

  // Category label
  const categoryEl = document.querySelector('.legal-category');
  if (categoryEl) captureZhText(prefix + '.category', categoryEl);

  // Effective date
  const effectiveEl = document.querySelector('.legal-effective');
  if (effectiveEl) captureZhText(prefix + '.effective', effectiveEl);

  // Meta description
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) captureZhAttr(prefix + '.meta_description', metaDesc, 'content');

  // OG description (same key as meta description since content is identical)
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) captureZhAttr(prefix + '.meta_description', ogDesc, 'content');

  // Main legal content
  const contentEl = document.querySelector('.legal-content');
  if (contentEl) captureZhHtml(prefix + '.content', contentEl);
})();
