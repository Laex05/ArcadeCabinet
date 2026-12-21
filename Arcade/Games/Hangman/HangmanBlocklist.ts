/**
 * Words from the frequency list that make poor Hangman answers: names of people, places and brands, web and tech
 * leftovers (urls, file types, site sections), abbreviations that are not dictionary words, and words that are not
 * appropriate for a game on a shared screen. Lower case, separated by spaces.
 * To block another word, add it here.
 */
export const hangmanBlocklist: ReadonlySet<string> = new Set((
  'aaron aberdeen abortion abraham acdbentity acer adam adams adelaide adidas adipex adrian adsl adult adults ' +
  'adware afghanistan africa african airfare alabama alaska albania albany albert alberta albuquerque alcohol ' +
  'alex alexander alexandria alfred algeria alice allah allen alot amanda amazon ambien america american ' +
  'americans americas ampland amsterdam anaheim analog andale anderson andorra andrea andreas andrew andrews andy ' +
  'angela angeles angola anne annie antarctica anthony antigua antonio anymore anytime apache apnic apollo approx ' +
  'apps april arab arabia arabic argentina arizona arkansas arlington armenia armstrong arnold arthur aruba ' +
  'ashley asia asian asin asus athens atlanta auckland audi austin australia australian austria automation avon ' +
  'azerbaijan babes baghdad bahamas bahrain baltimore bangkok bangladesh baptist barbados barbara barbie ' +
  'barcelona basename beastality beatles bedford beer began behaviour beijing belarus belfast belgium belize ' +
  'belkin benjamin bennett benz berkeley berlin bermuda bernard bestsellers beverly bible biblical biodiversity ' +
  'biol birmingham bizrate blog blogger bloggers blogging blogs blonde bloomberg bluetooth blvd bolivia boolean ' +
  'booty bosnia boston botswana boutique bradford bradley brandon brazilian breast brian brighton brisbane ' +
  'bristol britain britannica british britney broadband brooklyn bruce brunette brunswick brussels bryan bryant ' +
  'budapest bufing bulgaria bulgarian burlington byte bytes cadillac calgary california calvin cambodia cambridge ' +
  'camcorder camcorders cameron cameroon campbell canada canadian canberra canon capitol carb cardiff carey ' +
  'caribbean carlo carlos carmen carolina caroline carroll carter casey casino casinos casio catherine cdna ' +
  'celebs celtic chan changelog charles charleston charlie charlotte cheapest checklist chelsea chem chen chester ' +
  'chevrolet chicago chile china chinese chris christ christian christianity christians christina christine ' +
  'christmas christopher chrysler cialis ciao cigarette cigarettes cincinnati cindy cingular cisco citysearch ' +
  'claire clara clark clarke cleveland clinton closest cnet cohen coleman collins cologne colombia colorado ' +
  'columbia columbus comm comp compaq concord conf config congo connecticut const consultancy coordinator cornell ' +
  'cornwall costa craig crawford cruz ctrl cuba curtis customise cyber cyprus czech dakota dallas dana daniel ' +
  'danish danny darwin dave david davidson davis dayton dealtime debian deborah debug december delaware delhi ' +
  'demo denied denmark dennis denver dept derek desktop desktops detroit deutsch deutsche deutschland devel ' +
  'deviant devon dialog diana diane dicke died diego diff diffs disco disney dist divx dominican donald doug ' +
  'douglas download downloadable downloaded downloading downloads drug drugs dubai dublin duncan durham dutch ' +
  'dvds dylan ebay ebony ebook ebooks ecommerce ecuador eddie eden edgar edinburgh edmonton edward edwards egypt ' +
  'egyptian elizabeth ellen elliott ellis elvis emacs emily eminem emirates endif england english epinions epson ' +
  'ericsson erik erotica escorts espn essex estonia ethernet ethiopia eugene euro europe european euros ' +
  'evanescence evans exec expansys expedia expertise expo fairfield fastest favour favourite favourites february ' +
  'feof ferrari fetish fiji filename filme findarticles findlaw finest finnish fioricet firefox firewire firmware ' +
  'flashers flickr florence florida floyd ford foto fotos france francis francisco frankfurt franklin fraser fred ' +
  'frederick freebsd freeware french friday frontpage fujitsu fundraising gabriel gambling gamecube gamespot ' +
  'garcia garmin gary gays george georgia gerald german germany gibraltar gibson gilbert glasgow glenn gmbh gonna ' +
  'google gordon gothic goto grande gratuit greece greek greene greensboro greg gregory grenada griffin ' +
  'groundwater guam guatemala guestbook guyana gzip hairy halifax halloween hamburg hamilton hampshire hampton ' +
  'handheld handhelds hansen harbour harley harold harris harrison harry hartford harvard harvey hawaii hawaiian ' +
  'hdtv healthcare heather hebrew helen helena henderson henry hewlett hilton hindu hispanic hitachi holdem ' +
  'holland hollywood holocaust homepage honduras honolulu hopkins hotmail hottest houston howard howto href html ' +
  'http hudson hugh hughes hugo hungarian hungary huntington hydrocodone hyundai iceland idaho ieee illinois ' +
  'inbox incl india indian indiana indianapolis indians indie indonesia indonesian info inkjet inline intel ' +
  'interracial intl intranet intro invision iowa ipaq ipod iran iraq iraqi ireland irish isaac isbn islam islamic ' +
  'israel israeli issn istanbul italia italian italiano italic italy itunes jackie jackson jacksonville jacob ' +
  'jamaica james jamie janet january japan japanese jason java javascript jefferson jeffrey jelsoft jennifer ' +
  'jeremy jerry jersey jerusalem jesse jessica jesus jewish jews jill joan joel john johnny johns johnson ' +
  'johnston jonathan jones jordan jose joseph joshua joyce juan judy julia julian julie july june justin kansas ' +
  'karen karl kate kathy katie katrina kazakhstan keith kelkoo kelly kennedy kenneth kenny kentucky kerry kevin ' +
  'kijiji kinda kingston kissing klein kong korea korean kruger kurt kuwait lafayette lancaster lanka laptop ' +
  'laptops larger larry latin latina latinas latino latvia lauderdale laura lauren lawrence lebanon leon leonard ' +
  'leone lesbian lesbians leslie levitra lewis lexington lexmark lexus liberia licking lifestyle lightbox lincoln ' +
  'linda lindsay lingerie linux lisa listprice lithuania livecam liverpool lloyd logitech london longest ' +
  'looksmart lopez louis louise louisiana louisville lowest lucas lucia luis luxembourg lycos lynn macedonia ' +
  'macintosh macromedia madagascar madison madonna madrid mailto maine malawi malaysia maldives manchester ' +
  'manhattan manitoba marcus mardi margaret maria mariah marie marijuana marilyn mario marion marriott marshall ' +
  'martha martin mary maryland mastercard matt matthew maui mauritius mazda mcdonald mediawiki medicare medline ' +
  'meetup melbourne melissa memphis ment mercedes metadata metallica metro mexican mexico meyer miami michael ' +
  'michel michelle michigan microsoft midi midwest mike milan miller milton milwaukee mini minneapolis minnesota ' +
  'minolta misc mississippi missouri mistress mitchell mitsubishi modified mods moldova moms monaco monday ' +
  'mongolia monica monroe montana montgomery montreal moore morgan morocco morrison moscow motorola mozambique ' +
  'mozilla mpeg mpegs mrna msgid msgstr msie multi multimedia mumbai munich murder murray mustang muze myanmar ' +
  'myers mysimon myspace mysql naked namespace namibia nancy nano naples nasa nascar nasdaq nashville nathan nato ' +
  'naturals naughty ncaa nebraska neil nelson nepal netherlands netscape nevada newark newbie newcastle ' +
  'newfoundland newman newport nextel niagara nicaragua nicholas nicole nigeria nightlife nikon nintendo nirvana ' +
  'nissan nokia norfolk norman norton norway norwegian notre nottingham november ntsc nutten nvidia oakland oclc ' +
  'october oecd offline ohio oklahoma oldest oliver olympic olympus omaha oman ontario oregon organisation ' +
  'oriental orlando orleans oscar ottawa outsourcing owen oxford packard paintball pakistan palestine palestinian ' +
  'pamela panasonic pantyhose paraguay paris paso patricia patrick paul paxil paypal pdas penn pennsylvania ' +
  'pentium perl permalink persian personals perth peru peter petersburg peterson phentermine phil philadelphia ' +
  'philip philippines philips phillips phoenix photoshop phpbb phys pichunter pics pierre pittsburgh pixel pixels ' +
  'playlist playstation plugin plugins plymouth pmid podcast podcasts pokemon poland polyphonic pontiac porsche ' +
  'portland portsmouth portugal portuguese postcard postcards postposted powell powerpoint powerseller prague ' +
  'prepaid preston prev princeton prix proc promo propecia prostores prot prozac pubmed puerto python qatar ' +
  'quebec queensland quizzes rachel raleigh rankings raymond rebecca recognised redhead reggae rehab reid reno ' +
  'replied retro reuters reynolds rhode rica richard richards richardson richmond ricky rico ringtone ringtones ' +
  'robbie robert roberts robertson robinson rochester roland roman romania rome ronald rosa rugby runtime russell ' +
  'russia russian rwanda ryan sacramento saddam safer sagem salem salvador samoa samsung samuel sandra santa ' +
  'sanyo sara sarah saskatchewan saturday saturn saudi savannah sbjct scotland scott scottish screensaver ' +
  'screensavers screenshot screenshots scsi scuba seafood sean seattle sega senegal september serbia sexual ' +
  'sexuality sexually shakespeare shakira shanghai shannon shareware sharon shaved sheffield sherman shopzilla ' +
  'shortcuts showtimes siemens signup simon simpson simpsons sims singapore sitemap skype slideshow slovak ' +
  'slovakia slovenia smallest smilies smith smithsonian smtp snowboard solaris solomon somalia somerset sony ' +
  'soonest soundtrack southampton spain spanish spanking sparc specified spencer spies springer springfield ' +
  'spyware stan stanford stanley startup stat statewide stephanie stephen steve steven stevens stewart stockholm ' +
  'struct stuart subaru sucking sudan suicide sullivan sunday supplied susan suse sussex suzuki swaziland sweden ' +
  'swedish swingers swiss switzerland sydney symantec syracuse syria tahoe taiwan tamil tampa tanzania taylor ' +
  'techrepublic teddy teen teens telecharger telecom tennessee terror terrorism terrorist terrorists terry texas ' +
  'thai thailand thehun thinkpad thomas thompson thomson thongs thumbzilla thursday tiffany timeline timothy tion ' +
  'tions titans titten tobacco tobago todd tokyo toolbar toolkit toronto torture toshiba toyota trackback ' +
  'trackbacks tracy tramadol trans transexual transexuales transsexual travesti trembl treo trinidad tripadvisor ' +
  'tucson tuesday tulsa tunisia turkish twiki tyler uganda ukraine ultram undertaken uniprotkb univ unix ' +
  'unsubscribe urls uruguay usda username usgs using usps utah utils uzbekistan valium vancouver vatican ' +
  'vbulletin vegas venezuela venice verde verified verizon vermont vernon verzeichnis victoria victorian vids ' +
  'vienna vietnam vietnamese viewpicture viii vincent virginia voip volkswagen volvo voyeurweb voyuer vsnet ' +
  'wagner wales walker wallace warcraft washington watson wayne webcam webcams webcast weblog weblogs webmaster ' +
  'webmasters webpage webshots website websites webster wednesday wellington wendy wesley westminster wichita ' +
  'widescreen wifi wiki wikipedia wiley william williams wilson windsor winston wisconsin wishlist worcester ' +
  'wordpress workflow workforce workstation worldcat worldwide wyoming xanax xbox xhtml yahoo yamaha yemen york ' +
  'yorkshire yugoslavia yukon zambia zdnet zealand zimbabwe zoloft zshops'
).split(' ').filter((word) => word.length > 0));
