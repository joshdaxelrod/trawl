// Common filler words by language, for Trending to ignore. Only Latin letters:
// Trending does not read other alphabets. Words that mean something in another
// supported language are left out, such as German "war" or Spanish "estado".
// Checked against NLTK's lists and stopwords-iso.
const split = (text) => text.trim().split(/\s+/);

export const BUILT_IN = {
  en: { name: "English", words: split(`
    a about above according across after again against ain all almost along already also
    although always among an and another any anyone anything are aren around at away back be
    became because become been before behind being below between both but by came can cannot
    channel click com come comes could couldn currently day days despite did didn didnt do does
    doesn doesnt doing don done dont down during each early etc even ever every everyone
    everything few first follow for from further get gets getting give given goes going gone got
    had hadn has hasn have haven having he her here hers herself him himself his hour hours how
    however http https in instead into is isn isnt it its itself just know known last later
    least less let like likely made make makes making many may maybe might mightn minute minutes
    month months more most much must mustn myself national near need needn never new next no nor
    not nothing now of off often on once one only onto or other our ours ourselves out over own
    perhaps rather really recently said same say says see seen shall share she should shouldn
    since so some sometimes still subscribe such take taken telegram tell than that thats the
    their theirs them themselves then there therefore theres these they thing things think this
    those though through thus time to today together tomorrow too toward towards two under
    unless until up upon us use used using very via want wants was wasn way we week weeks well
    went were weren what when where whether which while who whom whose why will with within
    without won would wouldn www year years yes yesterday yet you your yours yourself yourselves`) },
  de: { name: "German", words: split(`
    aber alle allein allem allen aller allerdings alles als also ander andere anderem anderen
    anderer anderes anderm andern anderr anders auch auf aus ausserdem außerdem bald bei beide
    beiden beim bereits bin bis bist bitte dabei dadurch dafür dagegen daher damals damit danach
    dann daran darauf daraus darf darin darüber darum darunter das dass dasselbe davon davor
    dazu dazwischen dein deine deinem deinen deiner deines dem demselben den denen denn
    denselben der deren derer derselbe derselben des deshalb desselben dessen deswegen dich die
    dies diese dieselbe dieselben diesem diesen dieser dieses dir doch dort drei durch dürfen
    durfte eben ebenso ein eine einem einen einer eines einfach einig einige einigem einigen
    einiger einiges einmal endlich entweder erst etwa etwas euch euer eure eurem euren eurer
    eures früher für gab ganz gar gegen gegenüber gehen geht gemacht genug gerade gern gestern
    gewesen gibt gleich hab habe haben habt hast hatte hätte hatten hätten heute hier hin hinter
    ich ihm ihn ihnen ihr ihre ihrem ihren ihrer ihres immer indem ins ist jahr jahre jahren
    jede jedem jeden jeder jedes jedoch jemand jene jenem jenen jener jenes jetzt kam kanal kann
    kaum kein keine keinem keinen keiner keines kommen kommt können konnte könnte konnten machen
    macht mal manche manchem manchen mancher manches mehr mein meine meinem meinen meiner meines
    mich mir mit möchte möglich morgen muss müssen musste nach nachdem nein neue neuen nicht
    nichts nie niemand noch nun nur ob oben oder oft ohne sagt sagte schon sehr sei seien sein
    seine seinem seinen seiner seines seit seitdem selbst sich sie sind sogar solche solchem
    solchen solcher solches soll sollen sollte sondern sonst sowie später statt steht tag tage
    tagen trotzdem über überhaupt übrigens uhr und uns unser unsere unserem unseren unseres
    unter viel viele vielen vielleicht vom von vor während wäre waren warum was weg wegen weil
    weiter weitere welche welchem welchen welcher welches wem wen wenig wenige wenn wer werde
    werden wie wieder wieso will wir wird wirklich wirst wissen wohl wollen wollte worden wurde
    würde wurden würden zeit zuerst zum zunächst zur zurück zusammen zwar zwei zwischen`) },
  fr: { name: "French", words: split(`
    afin aie aient aies ailleurs ainsi ait alors après assez au aucun aucune aujourd auquel aura
    aurai auraient aurais aurait auras aurez auriez aurions aurons auront aussi autant autre
    autres aux avaient avais avait avant avec avez aviez avions avoir avons ayant ayante ayantes
    ayants ayez ayons beaucoup bien car ceci cela celle celles celui cependant certain certaine
    certaines certains ces cet cette ceux chacun chaque chez combien comme comment concernant
    contre dans début dehors déjà depuis dernier dernière des dès désormais deux devant devrait
    dit doit doivent donc dont durant également elle elles encore enfin ensuite entre envers
    environ est et étaient étais était étant étante étantes étants etc été étée étées étés êtes
    étiez étions être eue eues eûmes eurent eus eusse eussent eusses eussiez eussions eut eût
    eûtes eux façon faire fais fait faites faut font fûmes furent fus fusse fussent fusses
    fussiez fussions fut fût fûtes hier hors ici ils jamais jour jours jusqu jusque laquelle
    lequel les lesquels leur leurs longtemps lors lorsque lui maintenant mais malgré même mêmes
    merci mes moi moins mois mon néanmoins non nos notamment notre nous nouveau nouveaux
    nouvelle ont par parce parfois parmi pas pendant peu peut peuvent peux plupart plus
    plusieurs plutôt possible pour pourquoi pourrait première près puis puisque quand que quel
    quelle quelles quelque quelques quels qui quoi rien sans sauf selon sera serai seraient
    serais serait seras serez seriez serions serons seront ses seul seule seulement si soient
    sois soit sommes sont sous souvent soyez soyons suis sur tandis tant tel telle tels tes toi
    toujours tous tout toute toutefois toutes très trois trop une vais vers voici voilà vont vos
    votre vous`) },
  es: { name: "Spanish", words: split(`
    además ahora algo algún alguna algunas alguno algunos allí ante antes año años aquel aquella
    aquí así aún aunque ayer bajo bastante bien buen buena bueno cada casi cerca cierto cinco
    como cómo con conmigo cosa creo cual cualquier cuando cuándo cuanto cuánto cuatro dado dar
    debe deben debido decir dejó del demás dentro desde después día días dice dicen dicho dijo
    dio donde dónde dos durante ejemplo ella ellas ellos entonces entre erais éramos eran eres
    esa esas ese eso esos esta está estaba estabais estábamos estaban estabas estad estada
    estadas estáis estamos están estando estar estará estarán estarás estaré estaréis estaremos
    estaría estaríais estaríamos estarían estarías estas estás este esté estéis estemos estén
    estés esto estos estoy estuve estuviera estuvierais estuviéramos estuvieran estuvieras
    estuvieron estuviese estuvieseis estuviésemos estuviesen estuvieses estuvimos estuviste
    estuvisteis estuvo excepto fue fuera fuerais fuéramos fueran fueras fueron fuese fueseis
    fuésemos fuesen fueses fui fuimos fuiste fuisteis gran habéis había habíais habíamos habían
    habías habida habidas habido habidos habiendo habrá habrán habrás habré habréis habremos
    habría habríais habríamos habrían habrías hace hacer hacia han has hasta hay hayáis hayamos
    hayan hayas hecho hemos hizo hoy hube hubiera hubierais hubiéramos hubieran hubieras
    hubieron hubiese hubieseis hubiésemos hubiesen hubieses hubimos hubiste hubisteis hubo igual
    incluso junto lado largo las lejos les los luego manera mañana más mayor mediante mejor
    menos mientras mis misma mismo mismos modo momento mucha muchas mucho muchos muy nada nadie
    ningún ninguna ninguno nos nosotras nosotros nuestra nuestras nuestro nuestros nueva nuevo
    nunca otra otras otro otros para parece parte pero poco podría podrían por porque primer
    primera primero propia propio próximo pueda puede pueden pues que qué quien quién quienes
    quiere quizá quizás sabe seáis seamos según ser será serán serás seré seréis seremos sería
    seríais seríamos serían serías sido siempre siendo siente sigue siguiente sino sintiendo
    sobre sois sola solo sólo somos sus suya suyas suyo suyos tal también tampoco tan tanto
    tarde tendrá tendrán tendrás tendré tendréis tendremos tendría tendríais tendríamos tendrían
    tendrías tened tenéis tenemos tener tenga tengáis tengamos tengan tengas tengo tenía teníais
    teníamos tenían tenías tenida tenidas tenido tenidos teniendo tiene tienen tienes todas
    todavía todo todos tras través tres tus tuve tuviera tuvierais tuviéramos tuvieran tuvieras
    tuvieron tuviese tuvieseis tuviésemos tuviesen tuvieses tuvimos tuviste tuvisteis tuvo tuya
    tuyas tuyo tuyos última último una unas uno unos usted ustedes vamos varias varios veces ver
    vez vosotras vosotros voy vuestra vuestras vuestro vuestros`) },
  it: { name: "Italian", words: split(`
    abbastanza abbia abbiamo abbiano abbiate adesso agl agli alcuni all alla alle allo allora
    altra altre altri altrimenti altro anche ancora anni anno attraverso avanti avemmo avendo
    aver avere avesse avessero avessi avessimo aveste avesti avete aveva avevamo avevano avevate
    avevi avevo avrà avrai avranno avrebbe avrebbero avrei avremmo avremo avreste avresti avrete
    avrò avuta avute avuti avuto ben bene certo che chi chiunque ciò cioè circa coi col come
    comunque con contro cosa così cui dagl dagli dai dal dall dalla dalle dallo degl degli dei
    del della delle dello dentro detto deve devo dice dire dopo dov dove due dunque durante ebbe
    ebbero ebbi ecc ecco entrambi eppure erano eravamo eravate ero esempio esse essendo esser
    essere essi faccia facciamo facciano facciate faccio facemmo facendo facesse facessero
    facessi facessimo faceste facesti faceva facevamo facevano facevate facevi facevo fai fanno
    farà farai faranno farebbe farebbero farei faremmo faremo fareste faresti farete farò fatto
    fece fecero feci fino forse fosse fossero fossi fossimo foste fosti fra fui fummo fuori
    furono già giorni giorno gli grazie hai hanno ieri infatti inoltre insieme intanto invece
    lei loro lui magari mai meglio meno mentre mie miei molta molti molto momento negl negli nei
    nel nell nella nelle nello nemmeno neppure nessuno niente noi non nonostante nostra nostre
    nostri nostro nulla nuova nuovo oggi ogni ognuno oltre oppure ora ossia peggio per perché
    perciò perfino però persino più piuttosto poco poi possa potrebbe prima proprio può
    purtroppo qualche qualcosa qualcuno quale quali qualunque quando quanta quante quanti quanto
    quasi quel quella quelle quelli quello quest questa queste questi questo qui quindi sarà
    sarai saranno sarebbe sarebbero sarei saremmo saremo sareste saresti sarete sarò scorso
    secondo sei sembra sempre senza sia siamo siano siate siete solo soltanto sono sopra
    soprattutto sotto spesso sta stai stando stanno starà starai staranno starebbe starebbero
    starei staremmo staremo stareste staresti starete starò stata stava stavamo stavano stavate
    stavi stavo stemmo stessa stesse stessero stessi stessimo stesso steste stesti stette
    stettero stetti stia stiamo stiano stiate sto sua subito sugl sugli sui sul sull sulla sulle
    sullo suo suoi tale tali talvolta tanto tra tranne tre troppo tua tue tuo tuoi tutta
    tuttavia tutte tutti tutto ultimo una uno vai vari varie verso voi volta volte vostra vostre
    vostri vostro`) },
};
