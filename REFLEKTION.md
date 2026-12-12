# Reflektion – Komplettering, Avancerad fullstackutveckling

## 1. Varför Docker och docker-compose? Vad vinner jag på två tjänster?

Docker gör att appen körs likadant överallt: på min dator, i GitHub Actions och hos Render. Med en Dockerfile beskrivs hela miljön (Node-version, beroenden, startkommando) som kod, så "det fungerar på min dator" slutar vara ett problem. docker-compose låter mig starta både API och frontend med ett kommando (`docker compose up`), med gemensamt nätverk och konfiguration från en `.env`-fil.

Att dela upp appen i två tjänster gör att de kan byggas, deployas och skalas var för sig. Frontend är bara statiska filer som serveras av nginx, medan API:et är en Node-process. I molnet körs de också separat: API:et som Docker-container och frontend som statisk sida. Uppdelningen blev tydlig när jag försökte köra frontend-containern ensam. Det fungerade inte, eftersom nginx skickar `/api`-anrop vidare till tjänsten `api`, och det namnet finns bara i Docker-nätverket som compose skapar. Webbläsaren kan alltså inte anropa `http://api:3000` direkt, men nginx kan. Det visade varför compose behövs och hur tjänsterna hittar varandra via tjänstnamn.

## 2. Vad händer i pipelinen när jag pushar? Varför deploy bara på gröna tester?

Vid push till `main` startar GitHub Actions fyra jobb:

1. **test-and-build** – checkar ut koden, installerar beroenden (med npm-cache), kör testerna för API (Jest) och frontend (Vitest), bygger frontend, genererar API-dokumentationen och bygger båda Docker-images.
2. **codeql** – säkerhetsanalys av koden, körs parallellt.
3. **publish-docs** – publicerar API-dokumentationen till GitHub Pages när test-and-build är klart.
4. **deploy** – anropar Renders deploy hooks för API och frontend, men bara om både test-and-build och codeql lyckades (`needs: [test-and-build, codeql]`).

Auto-deploy är avstängt i Render, så pipelinen är det enda sättet att deploya. Jag testade det genom att medvetet ändra ett test så att det förväntade fel värde och pusha. Då blev test-and-build rött och både deploy och publish-docs hoppades över, så ingenting deployades. Det är hela poängen: koden som når användarna ska ha klarat testerna, annars kan en bugg gå rakt ut i produktion.

Jag stötte också på ett tillfälligt fel där publiceringen till GitHub Pages inte hittade sitt paket. När jag körde om jobbet fanns det plötsligt två paket med samma namn och det föll igen. Lösningen var en helt ny körning, och jag lade till att deploy och docs även kan startas manuellt (`workflow_dispatch`) för sådana fall.

## 3. Hur har jag använt loggning och övervakning för att felsöka?

API:et loggar vid start, varje request (metod, sökväg, statuskod, svarstid) och fel med stacktrace. Det lyssnar på `process.env.PORT` och `0.0.0.0` så att det fungerar i containrar och i molnet. Det finns också en `/health`-endpoint som Docker och Render använder för att kontrollera att tjänsten lever.

Loggar hjälpte mig flera gånger:

- **Docker health check:** första gången jag körde `docker compose up` markerades API:et som "unhealthy" fast det startade. Health check-loggen visade "Connection refused". Orsaken var att `localhost` i Alpine-imagen pekar på IPv6 (`::1`) medan servern lyssnade på IPv4. Att byta till `127.0.0.1` löste det. Utan loggen hade jag inte förstått varför.
- **Render build-logg:** första frontend-deployen misslyckades. Loggen visade `Missing script: "buil"`, ett stavfel i byggkommandot.
- **Frontend i molnet:** sidan visade "NetworkError". API:et svarade på `/health`, så felet låg i frontend. Genom att undersöka vilken adress som byggts in i frontendens JavaScript såg vi att `VITE_API_URL` var satt till en exempeladress i stället för min riktiga API-URL.
- **GitHub Actions:** när ett jobb blir rött visar loggen exakt vilket steg och test som föll, t.ex. förväntat och faktiskt värde.

I Render använder jag fliken **Logs** för live-loggar och **Events** för att se varje deploy och om health checken misslyckats.

## 4. Vilken prestandaåtgärd valde jag och varför?

Jag gjorde främst två saker:

- **HTTP-cache:** `GET /` skickar `Cache-Control: public, max-age=30`, så webbläsaren återanvänder svaret i 30 sekunder i stället för att anropa API:et igen. Det är enkelt, kräver ingen extra infrastruktur och minskar belastningen. Byggda frontend-filer har hash i filnamnet och cachas därför länge av nginx.
- **Cache i GitHub Actions:** `actions/setup-node` med `cache: npm` återanvänder npm-cachen mellan körningar, så `npm ci` går snabbare och pipelinen blir kortare.

Dockerfilerna kopierar dessutom `package*.json` före resten av koden, så att lagret med installerade beroenden återanvänds när bara koden ändras. Jag valde åtgärder som ger effekt direkt utan att göra appen mer komplicerad. En Redis-cache hade varit överdrivet för en så liten app.

## 5. Vilket säkerhetsverktyg har jag i pipelinen? Nackdelar?

Jag använder **CodeQL**, som analyserar koden efter kända sårbarhetsmönster och visar resultaten under Security i GitHub. Det hittade två verkliga problem som testerna inte fångade:

- **Format string (hög):** felloggen satte URL:en från requesten direkt i formatsträngen till `console.error`. En besökare kunde då lägga in `%s`-koder i URL:en och förvanska loggarna. Lösningen var att skicka URL:en som eget argument.
- **För tillåtande CORS (medel):** om `CORS_ORIGIN` saknades tillät API:et alla domäner (`*`). Nu finns ingen sådan fallback, och i Render är bara min frontend-adress tillåten.

Efter rättningarna stängdes varningarna automatiskt vid nästa körning.

Begränsningar: CodeQL hittar bara kända mönster, inte logiska fel. Det analyserar min egen kod men inte beroendena. `npm audit` visade 6 sårbarheter i utvecklingsverktygen som CodeQL inte rapporterade. CORS-varningen var dessutom delvis en bedömningsfråga, eftersom `*` var ett medvetet val för lokal utveckling. Ett verktyg kan flagga, men en människa måste avgöra. Analysen gör också pipelinen långsammare (ungefär en minut), och själva verktyget behöver underhållas: under arbetet fick jag uppgradera CodeQL från v3 till v4 eftersom v3 fasades ut.

## 6. Varför generera och publicera API-dokumentationen automatiskt?

Dokumentationen skrivs som `@openapi`-kommentarer direkt bredvid routerna i koden. Pipelinen genererar `openapi.json` med swagger-jsdoc vid varje push och publicerar den med Swagger UI på GitHub Pages. Fördelen är att dokumentationen inte kan glömmas bort eller bli inaktuell på samma sätt som ett separat dokument. Den uppdateras automatiskt när koden ändras, och den som ändrar en route ser kommentaren precis ovanför. Alla har alltid samma, aktuella version via en länk, och det sparar tid jämfört med att skriva och underhålla dokumentationen för hand.
