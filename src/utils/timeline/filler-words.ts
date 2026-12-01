// The game client's languages, so chat filler can be dropped whatever was typed.

const en = `
    about after all also am an and another any are as at be because been before
    being between both but by came can come could did do each for from get got
    has had he have her here him himself his how if in into is it like make many
    me might more most much must my never now of on only or other our out over
    said same should since some still such take than that the their them then
    there these they this those through to too under up very was way we well
    were what where which while who with would you your a i
`;

const de = `
    a ab aber ach acht achte achten achter achtes ag alle allein allem allen
    aller allerdings alles allgemeinen als also am an ander andere anderem
    anderen anderer anderes anderm andern anderr anders au auch auf aus ausser
    ausserdem außer außerdem b bald bei beide beiden beim beispiel bekannt
    bereits besonders besser besten bin bis bisher bist c d d.h da dabei dadurch
    dafür dagegen daher dahin dahinter damals damit danach daneben dank dann
    daran darauf daraus darf darfst darin darum darunter darüber das dasein
    daselbst dass dasselbe davon davor dazu dazwischen daß dein deine deinem
    deinen deiner deines dem dementsprechend demgegenüber demgemäss demgemäß
    demselben demzufolge den denen denn denselben der deren derer derjenige
    derjenigen dermassen dermaßen derselbe derselben des deshalb desselben
    dessen deswegen dich die diejenige diejenigen dies diese dieselbe dieselben
    diesem diesen dieser dieses dir doch dort drei drin dritte dritten dritter
    drittes du durch durchaus durfte durften dürfen dürft e eben ebenso ehrlich
    ei ei, eigen eigene eigenen eigener eigenes ein einander eine einem einen
    einer eines einig einige einigem einigen einiger einiges einmal eins elf en
    ende endlich entweder er ernst erst erste ersten erster erstes es etwa etwas
    euch euer eure eurem euren eurer eures f folgende früher fünf fünfte fünften
    fünfter fünftes für g gab ganz ganze ganzen ganzer ganzes gar gedurft gegen
    gegenüber gehabt gehen geht gekannt gekonnt gemacht gemocht gemusst genug
    gerade gern gesagt geschweige gewesen gewollt geworden gibt ging gleich gott
    gross grosse grossen grosser grosses groß große großen großer großes gut
    gute guter gutes h hab habe haben habt hast hat hatte hatten hattest hattet
    heisst her heute hier hin hinter hoch hätte hätten i ich ihm ihn ihnen ihr
    ihre ihrem ihren ihrer ihres im immer in indem infolgedessen ins irgend ist
    j ja jahr jahre jahren je jede jedem jeden jeder jedermann jedermanns jedes
    jedoch jemand jemandem jemanden jene jenem jenen jener jenes jetzt k kam
    kann kannst kaum kein keine keinem keinen keiner keines kleine kleinen
    kleiner kleines kommen kommt konnte konnten kurz können könnt könnte l lang
    lange leicht leide lieber los m machen macht machte mag magst mahn mal man
    manche manchem manchen mancher manches mann mehr mein meine meinem meinen
    meiner meines mensch menschen mich mir mit mittel mochte mochten morgen muss
    musst musste mussten muß mußt möchte mögen möglich mögt müssen müsst müßt n
    na nach nachdem nahm natürlich neben nein neue neuen neun neunte neunten
    neunter neuntes nicht nichts nie niemand niemandem niemanden noch nun nur o
    ob oben oder offen oft ohne ordnung p q r recht rechte rechten rechter
    rechtes richtig rund s sa sache sagt sagte sah satt schlecht schluss schon
    sechs sechste sechsten sechster sechstes sehr sei seid seien sein seine
    seinem seinen seiner seines seit seitdem selbst sich sie sieben siebente
    siebenten siebenter siebentes sind so solang solche solchem solchen solcher
    solches soll sollen sollst sollt sollte sollten sondern sonst soweit sowie
    später startseite statt steht suche t tag tage tagen tat teil tel tritt
    trotzdem tun u uhr um und und? uns unse unsem unsen unser unsere unserer
    unses unter v vergangenen viel viele vielem vielen vielleicht vier vierte
    vierten vierter viertes vom von vor w wahr? wann war waren warst wart warum
    was weg wegen weil weit weiter weitere weiteren weiteres welche welchem
    welchen welcher welches wem wen wenig wenige weniger weniges wenigstens wenn
    wer werde werden werdet weshalb wessen wie wieder wieso will willst wir wird
    wirklich wirst wissen wo woher wohin wohl wollen wollt wollte wollten worden
    wurde wurden während währenddem währenddessen wäre würde würden x y z z.b
    zehn zehnte zehnten zehnter zehntes zeit zu zuerst zugleich zum zunächst zur
    zurück zusammen zwanzig zwar zwei zweite zweiten zweiter zweites zwischen
    zwölf über überhaupt übrigens
`;

const fr = `
    être avoir faire a au aux avec ce ces dans de des du elle en et eux il je la
    le leur lui ma mais me même mes moi mon ne nos notre nous on ou où par pas
    pour qu que qui sa se ses son sur ta te tes toi ton tu un une vos votre vous
    c d j l à m n s t y été étée étées étés étant suis es est sommes êtes sont
    serai seras sera serons serez seront serais serait serions seriez seraient
    étais était étions étiez étaient fus fut fûmes fûtes furent sois soit soyons
    soyez soient fusse fusses fût fussions fussiez fussent ayant eu eue eues eus
    ai as avons avez ont aurai auras aura aurons aurez auront aurais aurait
    aurions auriez auraient avais avait avions aviez avaient eut eûmes eûtes
    eurent aie aies ait ayons ayez aient eusse eusses eût eussions eussiez
    eussent ceci cela cet cette ici ils les leurs quel quels quelle quelles sans
    soi
`;

const es = `
    a un el ella y sobre de la que en los del se las por para con no una su al
    lo como más pero sus le ya o porque cuando muy sin también me hasta donde
    quien desde nos durante uno ni contra ese eso mí qué otro él cual poco mi tú
    te ti sí
`;

const it = `
    ad al allo ai agli all agl alla alle con col coi da dal dallo dai dagli dall
    dagl dalla dalle di del dello dei degli dell degl della delle in nel nello
    nei negli nell negl nella nelle su sul sullo sui sugli sull sugl sulla sulle
    per tra contro io tu lui lei noi voi loro mio mia miei mie tuo tua tuoi tue
    suo sua suoi sue nostro nostra nostri nostre vostro vostra vostri vostre mi
    ti ci vi lo la li le gli ne il un uno una ma ed se perché anche come dov
    dove che chi cui non più quale quanto quanti quanta quante quello quelli
    quella quelle questo questi questa queste si tutto tutti a c e i l o ho hai
    ha abbiamo avete hanno abbia abbiate abbiano avrò avrai avrà avremo avrete
    avranno avrei avresti avrebbe avremmo avreste avrebbero avevo avevi aveva
    avevamo avevate avevano ebbi avesti ebbe avemmo aveste ebbero avessi avesse
    avessimo avessero avendo avuto avuta avuti avute sono sei è siamo siete sia
    siate siano sarò sarai sarà saremo sarete saranno sarei saresti sarebbe
    saremmo sareste sarebbero ero eri era eravamo eravate erano fui fosti fu
    fummo foste furono fossi fosse fossimo fossero essendo faccio fai facciamo
    fanno faccia facciate facciano farò farai farà faremo farete faranno farei
    faresti farebbe faremmo fareste farebbero facevo facevi faceva facevamo
    facevate facevano feci facesti fece facemmo faceste fecero facessi facesse
    facessimo facessero facendo sto stai sta stiamo stanno stia stiate stiano
    starò starai starà staremo starete staranno starei staresti starebbe
    staremmo stareste starebbero stavo stavi stava stavamo stavate stavano
    stetti stesti stette stemmo steste stettero stessi stesse stessimo stessero
    stando
`;

const pl = `
    a aby ach acz aczkolwiek aj albo ale ależ ani aż bardziej bardzo bo bowiem
    by byli bynajmniej być był była było były będzie będą cali cała cały ci cię
    ciebie co cokolwiek coś czasami czasem czemu czy czyli daleko dla dlaczego
    dlatego do dobrze dokąd dość dużo dwa dwaj dwie dwoje dziś dzisiaj gdy gdyby
    gdyż gdzie gdziekolwiek gdzieś i ich ile im inna inne inny innych iż ja ją
    jak jakaś jakby jaki jakichś jakie jakiś jakiż jakkolwiek jako jakoś je
    jeden jedna jedno jednak jednakże jego jej jemu jest jestem jeszcze jeśli
    jeżeli już każdy kiedy kilka kimś kto ktokolwiek ktoś która które którego
    której który których którym którzy ku lat lecz lub ma mają mało mam mi mimo
    między mną mnie mogą moi moim moja moje może możliwe można mój mu musi my na
    nad nam nami nas nasi nasz nasza nasze naszego naszych natomiast natychmiast
    nawet nią nic nich nie niech niego niej niemu nigdy nim nimi niż no o obok
    od około on ona one oni ono oraz oto owszem pan pana pani po pod podczas
    pomimo ponad ponieważ powinien powinna powinni powinno poza prawie przecież
    przed przede przedtem przez przy roku również sam sama są się skąd sobie
    sobą sposób swoje ta tak taka taki takie także tam te tego tej temu ten
    teraz też to tobą tobie toteż trzeba tu tutaj twoi twoim twoja twoje twym
    twój ty tych tylko tym u w wam wami was wasz zaś wasza wasze we według wiele
    wielu więc więcej tę wszyscy wszystkich wszystkie wszystkim wszystko wtedy
    wy właśnie z za zapewne zawsze ze zł znowu znów został żaden żadna żadne
    żadnych że żeby
`;

const pt = `
    a à adeus agora aí ainda além algo alguém algum alguma algumas alguns ali
    ampla amplas amplo amplos ano anos ante antes ao aos apenas apoio após
    aquela aquelas aquele aqueles aqui aquilo área as às assim até atrás através
    baixo bastante bem boa boas bom bons breve cá cada catorze cedo cento
    certamente certeza cima cinco coisa coisas com como conselho contra contudo
    custa da dá dão daquela daquelas daquele daqueles dar das de debaixo dela
    delas dele deles demais dentro depois desde dessa dessas desse desses desta
    destas deste destes deve devem devendo dever deverá deverão deveria deveriam
    devia deviam dez dezenove dezesseis dezessete dezoito dia diante disse disso
    disto dito diz dizem dizer do dois dos doze duas dúvida e é ela elas ele
    eles em embora enquanto entre era eram éramos és essa essas esse esses esta
    está estamos estão estar estas estás estava estavam estávamos este esteja
    estejam estejamos estes esteve estive estivemos estiver estivera estiveram
    estivéramos estiverem estivermos estivesse estivessem estivéssemos estiveste
    estivestes estou etc eu exemplo faço falta favor faz fazeis fazem fazemos
    fazendo fazer fazes feita feitas feito feitos fez fim final foi fomos for
    fora foram fôramos forem forma formos fosse fossem fôssemos foste fostes fui
    geral grande grandes grupo há haja hajam hajamos hão havemos havia hei hoje
    hora horas houve houvemos houver houvera houverá houveram houvéramos
    houverão houverei houverem houveremos houveria houveriam houveríamos
    houvermos houvesse houvessem houvéssemos isso isto já la lá lado lhe lhes lo
    local logo longe lugar maior maioria mais mal mas máximo me meio menor menos
    mês meses mesma mesmas mesmo mesmos meu meus mil minha minhas momento muita
    muitas muito muitos na nada não naquela naquelas naquele naqueles nas nem
    nenhum nenhuma nessa nessas nesse nesses nesta nestas neste nestes ninguém
    nível no noite nome nos nós nossa nossas nosso nossos nova novas nove novo
    novos num numa número nunca o obra obrigada obrigado oitava oitavo oito onde
    ontem onze os ou outra outras outro outros para parece parte partir paucas
    pela pelas pelo pelos pequena pequenas pequeno pequenos per perante perto
    pode pude pôde podem podendo poder poderia poderiam podia podiam põe põem
    pois ponto pontos por porém porque porquê posição possível possivelmente
    posso pouca poucas pouco poucos primeira primeiras primeiro primeiros
    própria próprias próprio próprios próxima próximas próximo próximos puderam
    quais quáis qual quando quanto quantos quarta quarto quatro que quê quem
    quer quereis querem queremas queres quero questão quinta quinto quinze
    relação sabe sabem são se segunda segundo sei seis seja sejam sejamos sem
    sempre sendo ser será serão serei seremos seria seriam seríamos sete sétima
    sétimo seu seus sexta sexto si sido sim sistema só sob sobre sois somos sou
    sua suas tal talvez também tampouco tanta tantas tanto tão tarde te tem tém
    têm temos tendes tendo tenha tenham tenhamos tenho tens ter terá terão
    terceira terceiro terei teremos teria teriam teríamos teu teus teve ti tido
    tinha tinham tínhamos tive tivemos tiver tivera tiveram tivéramos tiverem
    tivermos tivesse tivessem tivéssemos tiveste tivestes toda todas todavia
    todo todos trabalho três treze tu tua tuas tudo última últimas último
    últimos um uma umas uns vai vais vão vários vem vêm vendo vens ver vez vezes
    viagem vindo vinte vir você vocês vos vós vossa vossas vosso vossos zero
`;

const ru = `
    и в во не что он на я с со как а то все она так его но да ты к у же вы за бы
    по только ее мне было вот от меня еще нет о из ему теперь когда даже ну ли
    если уже или ни быть был него до вас нибудь уж вам сказал ведь там потом
    себя ничего ей может они тут где есть надо ней для мы тебя их чем была сам
    чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому
    этого какой совсем ним этом почти мой тем чтобы нее были куда всех никогда
    сегодня можно при об другой хоть после над больше тот через эти нас про
    всего них какая много разве эту моя свою этой перед иногда лучше чуть том
    нельзя такой им более всегда конечно всю между это лишь
`;

const ko = `
    가 가까스로 가령 각 각각 각자 각종 갖고말하자면 같다 같이 개의치않고 거니와 거바 거의 것 것들 게다가 게우다 겨우 견지에서 결국
    겸사겸사 고려하면 고로 곧 공동으로 과 과연 관계없이 관하여 관한 관해서는 구 구체적으로 구토하다 그 그들 그때 그래 그래도 그래서
    그러나 그러니 그러니까 그러면 그러므로 그러한즉 그런데 그런즉 그럼 그렇지 그렇지만 그렇지않으면 그리고 그리하여 그만이다 그위에 그저
    그중에서 근거로 근거하여 기대여 기점으로 기준으로 기타 까닭으로 까악 까지 까지도 꽈당 끙끙 끼익 나 나머지는 남들 남짓 너 너희 너희들
    네 넷 년 놀라다 누구 다른 다만 다섯 다소 다수 다시말하면 다음 다음에 다음으로 단지 답다 당신 당장 대하면 대하여 대해서 댕그 더구나
    더군다나 더라도 더불어 더욱더 더욱이는 도달하다 도착하다 동시에 동안 된바에야 된이상 두번째로 둘 둥둥 뒤따라 뒤이어 든간에 들 등 등등
    딩동 따라 따라서 따위 딱 때 때문에 또 또한 뚝뚝 령 로 로부터 로써 륙 를 마음대로 마저 마저도 마치 막론하고 만약 만약에 만일 만큼
    말하자면 매 매번 메쓰겁다 몇 모 모두 무렵 무릎쓰고 무슨 무엇 무엇때문에 물론 및 바꾸어말하면 바꾸어말하자면 바로 바와같이 반대로
    반드시 버금 보는데서 보다더 보드득 본대로 봐 봐라 부터 불구하고 불문하고 붕붕 비걱거리다 비교적 비로소 비록 비슷하다 비하면 뿐만아니라
    뿐이다 삐걱 삐걱거리다 사 삼 생각한대로 설령 설마 설사 셋 소생 소인 솨 쉿 습니까 습니다 시각 시간 시작하여 시초에 시키다 실로
    심지어 아 아니 아니나다를가 아니라면 아니면 아니었다면 아래윗 아무거나 아무도 아야 아울러 아이 아이고 아이구 아이야 아이쿠 아하 아홉
    알았어 앗 앞에서 앞의것 야 약간 양자 어 어기여차 어느 어느것 어느곳 어느때 어느쪽 어느해 어디 어때 어떠한 어떤 어떤것 어떤것들
    어떻게 어떻해 어이 어째서 어쨋든 어찌 어찌됏든 어찌됏어 어찌하든지 어찌하여 언제 언젠가 얼마 얼마간 얼마나 얼마든지 얼마만큼 얼마큼
    엉엉 에 에게 에서 여 여기 여덟 여러분 여보시오 여부 여섯 여전히 여차 연관되다 연이서 영 영차 옆사람 예 예컨대 예하면 오 오로지
    오르다 오자마자 오직 오호 오히려 와 와르르 와아 왜 왜냐하면 외에도 요만큼 요만한걸 요컨대 우르르 우리 우리들 우선 운운 월 위하여
    위해서 윙윙 육 으로 으로서 으로써 을 응 응당 의 의거하여 의지하여 의해 의해되다 의해서 이 이것 이곳 이때 이라면 이래 이러이러하다
    이러한 이런 이럴정도로 이렇게되면 이렇게말하자면 이렇구나 이르기까지 이리하여 이만큼 이번 이봐 이상 이어서 이었다 이와같다면 이외에도
    이용하여 이유만으로 이젠 이지만 이쪽 이천구 이천육 이천칠 이천팔 인젠 일 일것이다 일곱 일단 일때 일반적으로 일지라도 입각하여 입장에서
    잇따라 있다 자 자기 자기집 자마자 자신 잠깐 잠시 저 저것 저것만큼 저기 저쪽 저희 전부 전자 전후 제 제각기 제외하고 조금 조차
    조차도 졸졸 좀 좋아 좍좍 주룩주룩 줄은모른다 중에서 중의하나 즈음하여 즉 즉시 지든지 지만 지말고 진짜로 쪽으로 차라리 참 참나
    첫번째로 쳇 총적으로 칠 콸콸 쾅쾅 쿵 타다 타인 탕탕 토하다 통하여 툭 퉤 틈타 팍 팔 퍽 펄렁 하 하게될것이다 하게하다 하겠는가
    하고있었다 하곤하였다 하구나 하기는한데 하기보다는 하기에 하나 하느니 하는것도 하는바 하더라도 하도다 하도록시키다 하도록하다 하든지
    하려고하다 하마터면 하면된다 하면서 하물며 하여금 하여야 하자마자 하지마 하지마라 하지만 하하 한다면 한데 한마디 한적이있다 한켠으로는
    한항목 할때 할만하다 할망정 할뿐 할수있다 할수있어 할줄알다 할지라도 할지언정 함께 해도된다 해도좋다 해봐요 해야한다 해요 했어요 향하다
    향하여 향해서 허 허걱 허허 헉 헉헉 헐떡헐떡 혹시 혹은 혼자 훨씬 휘익 휴 흐흐 흥 힘입어 ︿ ～ ￥
`;

const zh = `
    的 地 得 和 跟 与 及 向 并 等 更 已 含 做 我 你 他 她 们 某 该 各 每 这 那 哪 什 么 谁 年 月 日 时 分 秒 几 多 来
    在 就 又 很 呢 吧 吗 了 嘛 哇 儿 哼 啊 嗯 是 着 都 不 说 也 看 把 还 个 有 小 到 一 为 中 于 对 会 之 第 此 或 共
    按 请
`;

export const FILLER_WORDS = [en, de, fr, es, it, pl, pt, ru, ko, zh].flatMap(
    (list) => list.trim().split(/\s+/),
);
