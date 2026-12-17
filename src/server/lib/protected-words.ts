/**
 * The words behind `protected-names.ts`. This file is a block list, so it contains offensive language on purpose.
 *
 * Write words in lower case with plain letters and no spaces. Digits that stand for letters ("sh1t", "paypa1"),
 * repeated letters and separators are handled by the matcher, so only the normal spelling is needed here.
 * Before adding a word to `STRONG`, think of longer words and names that contain it ("Scunthorpe", "Siriporn").
 */

const list = (text: string): string[] => text.trim().split(/\s+/);

/* ------------------------------------------------------------------ Names that belong to someone else */

/**
 * Names people are tricked with. Blocked alone and next to a word from `POSING`, not in other combinations:
 * "sara-instagram" is fine. Leave out names that are also people ("Tamara", "Claude") or everyday words ("souq").
 */
export const BRANDS = list(`
  ${/* Payments and money transfer */ ""}
  paypal paypalme venmo cashapp cashme zelle stripe squareup klarna afterpay payoneer skrill neteller
 moneygram westernunion remitly worldremit transferwise revolut monzo n26 sofi alipay wechatpay
 wechat unionpay applepay googlepay gpay samsungpay amazonpay paytm phonepe razorpay mercadopago pagseguro
 adyen worldpay braintree visacard mastercard maestro amex americanexpress dinersclub discovercard
 whish whishmoney omt omtpay cashunited bobfinance benefitpay stcpay urpay fawry instapay vodafonecash
 mpesa airtelmoney orangemoney paysafecard webmoney qiwi payeer perfectmoney

 ${/* Banks: North America */ ""}
 chase jpmorgan jpmorganchase bankofamerica bofa wellsfargo citi citibank citigroup capitalone usbank usbancorp pnc
 pncbank truist tdbank goldmansachs morganstanley schwab charlesschwab fidelity vanguard etrade robinhood 
 allybank navyfederal usaa suntrust regionsbank keybank fifththird huntingtonbank mtbank citizensbank bmo
 scotiabank rbc royalbank cibc tangerinebank desjardins interac santanderus

 ${/* Banks: Europe */ ""}
 hsbc barclays barclaycard lloyds lloydsbank natwest rbs halifaxbank nationwide santander tsb coopbank deutschebank
 commerzbank postbank sparkasse dkb comdirect bnpparibas societegenerale creditagricole creditmutuel
 labanquepostale boursorama caissedepargne ingbank ingdirect rabobank abnamro bunq kbc belfius ubs creditsuisse
 juliusbaer raiffeisen unicredit intesasanpaolo bbva caixabank bankinter sabadell nordea danskebank swedbank
 handelsbanken sebbank erstebank bancobpm millenniumbcp caixageral pkobp mbank aibank bankofireland sberbank
 tinkoff alfabank vtb garantibbva isbank akbank yapikredi ziraatbank halkbank

 ${/* Banks: Lebanon and the Middle East */ ""}
 bankaudi banqueaudi audibank blombank blom byblosbank fransabank bankofbeirut sgbl sglb banquelibanaise
 banquelibanofrancaise libanofrancaise blfbank bankmed bankmedgroup creditlibanais 
 bbac ibllb iblbank intercontinentalbank firstnationalbank lgbbank lebanonandgulfbank libankbank cedrusbank
 banqueduliban bdllb arabbank housingbank bankaletihad cairoamman qnb qatarnationalbank
 commercialbankofqatar dohabank emiratesnbd enbd firstabudhabibank bankfab adcb mashreq mashreqbank 
 dubaiislamicbank rakbank alrajhi alrajhibank snb alahli alahlibank riyadbank alinma alinmabank sabb 
 bankalbilad bankaljazira nationalbankofkuwait nbk kfh kuwaitfinancehouse gulfbank burgan bankmuscat
 ahliunitedbank nationalbankofegypt banquemisr cib cibegypt alexbank bankofalexandria attijariwafa bmcebank

 ${/* Banks: Asia, Africa, Latin America, Oceania */ ""}
 sbi statebankofindia hdfc hdfcbank icici icicibank axisbank kotak pnbindia bankofbaroda icbc bankofchina
 chinaconstructionbank agriculturalbankofchina dbs dbsbank ocbc uobbank maybank cimb publicbankberhad bca bri
 bankmandiri bdo bpi metrobank gcash mufg smbc mizuho rakutenbank kakaobank standardchartered gtbank zenithbank
 accessbank firstbanknigeria ecobank fnb absa nedbank capitec itau bradesco nubank bancodobrasil caixaeconomica
 bancolombia davivienda banamex banorte commbank westpac anz nab bendigobank kiwibank worldbank federalreserve
 europeancentralbank

 ${/* Crypto */ ""}
 bitcoin ethereum binance coinbase metamask trustwallet kraken cryptocom blockchaincom ledgerwallet ledgerlive
 trezor okx bybit kucoin bitget bitfinex bitstamp huobi htx gateio mexc uniswap pancakeswap opensea phantomwallet
 exoduswallet tether usdt usdc solana dogecoin walletconnect

 ${/* Social networks and messengers */ ""}
 facebook messenger instagram whatsapp meta tiktok youtube twitter twittercom snapchat telegram signalapp
 discord linkedin pinterest reddit tumblr twitch vimeo wechatapp weibo viber skype zoom zoommeeting slack
 microsoftteams bereal bluesky truthsocial quora patreon substack buymeacoffee
 gofundme kickstarter tinder badoo grindr

 ${/* Technology */ ""}
 apple icloud itunes appstore appleid iphone google gmail googleplay googledrive playstore chrome android microsoft
 outlook hotmail office365 onedrive azure amazon amazonaws primevideo netflix spotify hulu disneyplus
 hbomax adobe dropbox docusign wetransfer github gitlab openai chatgpt anthropic nvidia samsung huawei
 xiaomi sony playstation xbox nintendo steam steampowered roblox fortnite epicgames minecraft riotgames
 ebay etsy shopify wordpress wix squarespace godaddy namecheap cloudflare norton mcafee avast kaspersky
 lastpass onepassword bitwarden yahoo aol protonmail salesforce intuit turbotax quickbooks geeksquad bestbuy

 ${/* Shopping, delivery, travel */ ""}
 aliexpress alibaba temu shein walmart costco ikea zalando asos noon namshi jumia talabat toters careem uber
 ubereats doordash deliveroo justeat grubhub lyft airbnb bookingcom expedia tripadvisor dhl fedex ups usps
 royalmail aramex libanpost dpd hermesparcel evri gls laposte correos poste canadapost australiapost
 emiratespost emirates etihad qatarairways middleeastairlines ogero etisalat verizon tmobile vodafone comcast
 xfinity cocacola pepsi mcdonalds starbucks kfc nike adidas gucci louisvuitton rolex

 ${/* Link tools, so nobody poses as one of them from here */ ""}
 linktree bitly tinyurl rebrandly shortio 

 ${/* Authorities and aid organizations */ ""}
 police interpol europol fbi cia nsa irs hmrc uscis dhs ssa medicare socialsecurity whitehouse unicef unhcr unrwa
 unitednations worldhealthorganization redcross redcrescent lebaneseredcross generalsecurity internalsecurityforces
 isf lebanesearmy civildefense

 ${/* Betting sites that spam short links */ ""}
 bet365 onexbet melbet betway bwin pokerstars 22bet mostbet betwinner parimatch
 starlingbank chimebank adibbank stakecom wisetransfer ingbanking 1xbet
`);

/** Words that turn a brand's name into a trap: "paypal-login", "instagram_support_24". */
export const POSING = list(`
  account accounts activate activation admin alert alerts auth authority bank banking bill billing claim claims confirm
  confirmation customercare customerservice fraud giveaway helpdesk helpline hotline locked login logon official password
   prize prizes recover recovery refund refunds reset reward rewards safety secure secured security signin staff
 support suspend suspended unlock validate validation verification verified verify verifying winner winners
  help delivery parcel package customs tracking track airdrop
`);

/** More of them for bio pages. A short link called "whatsapp-group" is normal; a page called that is not. */
export const POSING_PAGE = list(`
       agent agents app appeal apps assist assistance 
 blue bonus business card cards care center centre chat code
 contact corp crypto customer customers customerservice department desk doc docs email exchange
 form free gift giftcard giftcards gifts group home hq id inc info
 international invoice invoices iq lb lebanon limited limit live ltd mail mobile money net notice
 notification office offer offers online order orders page pay payment payments portal premium
 process promo real register renew renewal safe
 sale send service services shop sign signup site status store 
 survey tax team tech technical ticket tickets transfer uae uk update
 updates upgrade us usa user vip voucher vouchers wallet
 web webmail website win www com org gov
`);

/** Ordinary words that are only a problem as the whole name of a bio page. */
export const EXACT = list(`
  bank banks banking banque wallet cash payment payments checkout invoice refund password passwords signin
 signup account accounts verify verified verification secure government govt gov ministry embassy consulate
 court army military customs president parliament emergency ambulance administrator
 administration moderator moderators mod mods owner founder ceo sysadmin webmaster postmaster hostmaster noreply
 nobody anonymous everyone everybody guest user users test superuser system bot service services customer
 customerservice customersupport helpdesk legal dmca copyright affiliate affiliates 
   report reports phishing spam scam virus malware
  visa wise paymentsupport
`);

/* ------------------------------------------------------------------ Adult content and abuse */

/** Blocked wherever they appear inside a word. */
export const STRONG = list(`
  ${/* English */ ""}
  fuck fvck phuck motherfuk shit bitch biatch cunt asshole arsehole dickhead cocksuck bollock wanker
 jerkoff pissoff douchebag dipshit nigger nigga faggot wetback raghead towelhead

 ${/* Adult */ ""}
 porn hentai xnxx xhamster redtube youjizz brazzers spankbang eporner faphouse chaturbate
 stripchat livejasmin bongacam blowjob handjob rimjob footjob boobjob titjob deepthroat gangbang
 creampie cumshot bukkake camgirl sexcam sextape sexting sextoy sexshop sexdoll sexchat sexworker cybersex
 phonesex buttplug butthole vibrator dildo masturbat ejaculat clitoris vagina boobs titties tittyf jizz upskirt
 femdom dominatrix cuckold futanari ahegao lolicon shotacon callgirl escortservice stripclub
  sugardaddy sugarbaby 

 ${/* Abuse of children and people, always refused */ ""}
 preteen jailbait pedophil paedophil childabuse pthc incest bestiality zoophil necrophil
   gangrape

 ${/* Extremism and violence */ ""}
 hitler naziparty neonazi siegheil heilhitler whitesupremac kukluxklan alqaeda alqaida daesh bokoharam
 killyourself schoolshoot massshoot

 ${/* Arabic in Latin letters */ ""}
 sharmout sharmut sharmoot charmout charmuta sharameet kahbe qahba 2ahba kessemak kesemak kisemak kissomak
 kosomak kosomk kessommak kisommak ksomak kesomak kosemak 5ara ayrefik ayrebik ayrifik ayribik ayrfik airfik
 niktak nikommak nikomak nikemak nikmok manyak manyouk manyuk zebbi zobbi teezak tizak 

 ${/* French */ ""}
 putain connard connasse encule enculer couille niquetamere niquetame filsdepute merdeux branleur

 ${/* Spanish and Portuguese */ ""}
 hijodeputa mierda cabron pendejo chingada chingatu caralho buceta putaria filhodaputa arrombado

 ${/* German, Italian, Dutch */ ""}
 fotze arschloch scheisse wichser hurensohn schlampe vaffanculo stronzo puttana minchia kankerhoer

 ${/* Turkish, Russian, Polish, Hindi and Urdu */ ""}
 siktir orospu yarrak aminakoy aminako blyat pizdec pizdets kurwa jebac madarchod maderchod bhenchod behenchod
 chutiya bhosdi bhosri
  nudes onlyfans ibnsharm wankers
`);

/** Blocked as a word of its own, anywhere in the name: "my_slut_page", "tits2024". */
export const WORDS = list(`
  arse assclown asshat jackass dumbass fatass bastard bastards bollox bugger buggers tosser twat twats wank
 wanks slut sluts slutty whore whores thot thots skank skanks douche fuk fuks fuker fcking fcker stfu gtfo
 sht pussy pussies tits titty boob cums cumming anal anus penis penises vulva clit clits cameltoe
 milf gilf dilf horny orgasm orgasms orgy orgies threesome erotic erotica fetish bdsm bondage nsfw xxx xxxx rule34
 topless fap fapping smut kinky prostitute prostitutes prostitution brothel brothels strippers
 stripper striptease swingers nudity nudist nudists ecchi squirting creampies cam4 tube8 sexo sexe sexi sexxx sexxy
 rape rapes raped rapist rapists molest molester pedo pedos paedo incel incels nazi nazis kkk
 retard retards retarded spic spics chink chinks gook gooks paki pakis tranny trannies beaner beaners
 kys 
 khara khra 5ra zebb zobb metnak 
 pute putes merde batard puta putas puto putos verga culo joder merda cazzo scheiss ficken
 pizda chuj gandu
  asswipe jackoff pr0n xvideo xvideos fansly camboy camboys whitepower salope salopes bullcrap sh1t
  noods
`);

/** Words with an innocent meaning too: blocked alone or among `FILLERS`, so "dick_cheney" and "sex_education" pass. */
export const MIXED = list(`
  sex sexy ass asses dick dicks cock cocks nude naked hoe hoes crap piss pissed prick pricks damn screw butt butts
  booty escort escorts stripping voyeur lust semen labia nipple nipples coon coons dyke dykes loli underage virgin
  virgins spank spanking squirt kink swinger adult adults
  suicide murder murderer terrorist terrorists terrorism bomb bomber genocide
  cocaine heroin meth fentanyl mdma ecstasy lsd ketamine weed marijuana cannabis steroids xanax oxycontin tramadol
  viagra cialis levitra
  casino gambling
  chatte polla porra amk tiz
  cum tit sperm hooker hookers kike kikes isis koss kess nayek neek nique suka fck tizi teez kuss
  intercourse hardcore softcore pervert perv pervs
`);

/** What may stand around a `MIXED` or `WORDS` word without making it innocent. */
export const FILLERS = list(`
    and the my your our me you we his for with no yes are so too very
 free hot live big huge small tiny best top new real true only all any more most super mega ultra extra good bad
 cam cams chat chats call calls dating date dates meet meets hookup video videos vid vids pic pics picture pictures
 photo photos image images clip clips movie movies film films gif gifs tube hub site sites club party show shows time
 app apps link links page pages web online now today tonight daily 24 18 69 xx 
 girl girls gurl boy boys guy guys man men woman women lady ladies teen teens babe babes baby wife wives mom moms
 mommy daddy dad sister couple couples model models queen king god goddess master slave
 arab arabs arabic lebanese lebanon beirut asian indian latina latinas latin russian turkish french black white ebony
 blonde brunette local near
 love lover lovers loving want wants need needs give gives get gets take takes send sends eat eats suck sucks sucker
 sucking lick licks licking kick kicks kicked kiss kissing ride rides smell smells buy sell sale sells cheap order
 shop store price prices deal dealer delivery toy toys story stories leak leaks leaked private vip premium content
 fan fans amateur homemade public hidden secret dirty naughty nasty wild wet hard horny tight fat thick lazy dumb
 smart stupid ugly old young holy head face hole holes hat wipe net
 kid kids child children baby18 world land zone channel account profile
 emak ommak immak ummak okhtak ekhtak ikhtak
`);

/* ------------------------------------------------------------------ What the rules above would get wrong */

/** Taken out of a word before looking for `STRONG`, because they contain one by accident. */
export const INNOCENT = [
  "scunthorpe",
  "shiitake",
  "shitake",
  // Japanese surnames: Yamashita, Matsushita, Takeshita.
  "shita(?!ss)",
  "(?:es|sus|wes|middle)sex",
  // push it, publish it, smash it ...
  "(?:[bcdfghlmprw]|br|cr|fl|sl|sm|spl|st|tr|th|fin|publ|pol)[aiu]shit$",
  "snigger",
  // The Shiite community, and a game of golf gone wrong.
  "shiit(?:e|es|a|ism)$",
  "mishit",
  "whittler",
  "swanker",
  "allcock",
  // "poorness", and the name Poornima.
  "poorn(?=[aei])",
  "therap",
  "niggard",
  // Thai names: Siriporn, Pornchai.
  "porn(?:chai|thip|tip|pan|phan|sak|pim|nat|sri|wipa|sawan)",
  "(?:si(?:ri)?|som|supa|am|um|jira|wilai|suda|thida|natta|nara|wara|chira|achara|sasi|kana|panta)porn",
  "pornic",
];
