# Curiosità30Secondi

Una curiosità al giorno, spiegata in un video animato di **30 secondi**, con spiegazione semplice, quiz e approfondimenti per la scuola. In italiano, responsive per telefono e computer.

Sito online: https://matthiasdantone-3ds.github.io/Curiosita30Secondi/

## Funzioni principali

- **Curiosità del giorno**: 31 curiosità (una al mese), scelta in base alla data, con navigazione tra i giorni passati.
- **Video da 30 secondi**: player animato con 5 scene, sottotitoli, barra di avanzamento, pausa/riprendi, “da capo”, schermo intero e voce narrante italiana (se il browser supporta la sintesi vocale).
- **Spiegazione semplice**: tre paragrafi chiari, una curiosità extra (“Lo sapevi?”) e glossario con parole da ricordare.
- **Quiz**: una domanda a tre risposte per ogni curiosità, con correzione e spiegazione. I risultati vengono registrati.
- **Per la scuola**: collegamenti alle materie, glossario e un’idea di lezione.
- **Esplora**: ricerca testuale e filtro per materia (Chimica, Fisica, Biologia, Terra, Astronomia, Tecnologia, Psicologia, Matematica).
- **Preferiti**: salva e togli le curiosità con la stella.
- **Profilo**: account locale con punti, video guardati, quiz corretti, preferiti e serie di giorni consecutivi.
- **Ospite**: tutte le funzioni si possono usare anche senza account.

## Sicurezza e account

- L’account è **locale al dispositivo**: utenti e progressi sono salvati nel `localStorage` del browser. Non c’è un server e nessun dato viene inviato altrove.
- Le password **non sono mai salvate in chiaro**. Vengono salvate solo come **hash bcrypt con salt** (bcryptjs, costo 10, formato `$2b$10$...`); il salt è generato a caso e incluso nell’hash.
- Nel codice del browser non ci sono **chiavi API, token o segreti**.
- Limite dichiarato: essendo un sito statico, l’account serve a distinguere i profili sul dispositivo, non a proteggere dati su un server. Per una protezione lato server servirebbe un backend autenticato.

## Come funzionano i video

I video sono animazioni generate nell’app (HTML/CSS/JS) di durata esatta di 30 secondi: ogni curiosità ha 5 scene con sottotitoli, illustrazioni animate e, facoltativamente, narrazione tramite la voce italiana del browser. Non sono file MP4 esterni: così il sito funziona offline dopo il primo caricamento e non dipende da servizi esterni.

## Sviluppo

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # test di dati, rotazione giornaliera, hash bcrypt e statistiche
npm run build    # genera la cartella docs/ con il sito statico
npm run preview  # anteprima della build su http://localhost:3000
```

## Struttura

```
index.html               pagina sorgente Vite
src/main.js              viste, navigazione, quiz, profilo
src/lib/player.js        player del video da 30 secondi
src/lib/store.js         account locali con bcrypt, preferiti, progressi
src/data/part1-3.js      31 curiosità (contenuti)
src/data/curiosities.js  catalogo, materie e logica della curiosità del giorno
src/styles.css           stile responsive
tests/                   test automatici (node:test)
.github/workflows/       compilazione e pubblicazione su GitHub Pages
```

## Pubblicazione

Il sito è pubblicato con **GitHub Pages** tramite GitHub Actions: a ogni push sul branch `main`, il workflow `.github/workflows/deploy.yml` esegue i test, compila il sito con Vite e pubblica la cartella `docs/`.

Repository: https://github.com/MatthiasDantone-3DS/Curiosita30Secondi

## Contenuti

Testi e quiz sono scritti per un uso didattico. Alcuni argomenti (per esempio lo sbadiglio o l’effetto delle fusa) sono presentati come ipotesi scientifiche ancora in studio, non come certezze.
