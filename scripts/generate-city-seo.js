#!/usr/bin/env node
/**
 * Generates SEO city/country landing pages under web/staedte/
 * and refreshes web/sitemap.xml + web/staedte/index.html
 *
 * Run: node scripts/generate-city-seo.js
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "web", "staedte");
const SITEMAP = path.join(ROOT, "web", "sitemap.xml");
const BASE = "https://luckystaxiapp.de";
/** Website landing (never 404). Real App Store link lives on app.html until Apple indexes the listing. */
const APP_STORE_URL = `${BASE}/app.html`;
/** ISO date for sitemap lastmod (refresh signal for Google). */
const LASTMOD = new Date().toISOString().slice(0, 10);
/** Higher sitemap priority for Metropolregion Rhein-Neckar / Firmensitz. */
const RN_SLUGS = new Set([
  "speyer",
  "ludwigshafen",
  "mannheim",
  "heidelberg",
  "worms",
  "frankenthal",
  "landau",
  "neustadt-an-der-weinstrasse",
  "altrip",
  "schifferstadt",
  "mutterstadt",
  "limburgerhof",
  "waldsee",
  "roemerberg",
  "berghausen",
  "schwegenheim",
  "bellheim",
  "woerth-am-rhein",
  "jockgrim",
  "schwetzingen",
  "hockenheim",
  "weinheim",
  "wiesloch",
  "germersheim",
  "hassloch",
  "bad-duerkheim",
  "ettlingen",
]);

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escJson(s) {
  return JSON.stringify(String(s));
}

/** German cities: [name, landmarks] */
const DE_CITIES = [
  ["Berlin", "Hauptbahnhof, Alexanderplatz, Flughafen BER"],
  ["Hamburg", "Hauptbahnhof, Hafen, Reeperbahn"],
  ["München", "Hauptbahnhof, Marienplatz, Flughafen"],
  ["Köln", "Dom, Hauptbahnhof, Rheinauhafen"],
  ["Frankfurt am Main", "Hauptbahnhof, Flughafen, Bankenviertel"],
  ["Stuttgart", "Hauptbahnhof, Schlossplatz, Messe"],
  ["Düsseldorf", "Hauptbahnhof, Altstadt, Flughafen"],
  ["Leipzig", "Hauptbahnhof, Innenstadt, Messe"],
  ["Dortmund", "Hauptbahnhof, Westfalenpark, Signal Iduna Park"],
  ["Essen", "Hauptbahnhof, Rüttenscheid, Folkwang"],
  ["Bremen", "Hauptbahnhof, Marktplatz, Überseestadt"],
  ["Dresden", "Hauptbahnhof, Altstadt, Neustadt"],
  ["Hannover", "Hauptbahnhof, Opernplatz, Messe"],
  ["Nürnberg", "Hauptbahnhof, Altstadt, Messe"],
  ["Duisburg", "Hauptbahnhof, Innenhafen, Marxloh"],
  ["Bochum", "Hauptbahnhof, Bermuda3eck, Ruhr-Universität"],
  ["Wuppertal", "Hauptbahnhof, Schwebebahn, Elberfeld"],
  ["Bielefeld", "Hauptbahnhof, Altstadt, Universität"],
  ["Bonn", "Hauptbahnhof, Museumsmeile, Beuel"],
  ["Münster", "Hauptbahnhof, Prinzipalmarkt, Aasee"],
  ["Karlsruhe", "Hauptbahnhof, Innenstadt, Messe"],
  ["Bruchsal", "Schloss, Bahnhof, Innenstadt"],
  ["Bretten", "Melanchthonhaus, Bahnhof, Innenstadt"],
  ["Mannheim", "Quadrate, Hauptbahnhof, Neckarstadt"],
  ["Augsburg", "Hauptbahnhof, Altstadt, Universität"],
  ["Wiesbaden", "Hauptbahnhof, Kurviertel, Rheingau"],
  ["Mönchengladbach", "Hauptbahnhof, Rheydt, Innenstadt"],
  ["Gelsenkirchen", "Hauptbahnhof, Arena, Schalke"],
  ["Braunschweig", "Hauptbahnhof, Burgplatz, Magniviertel"],
  ["Chemnitz", "Hauptbahnhof, Innenstadt, Technische Universität"],
  ["Kiel", "Hauptbahnhof, Hafen, Förde"],
  ["Aachen", "Hauptbahnhof, Dom, Markt"],
  ["Halle (Saale)", "Hauptbahnhof, Marktplatz, Peißnitz"],
  ["Magdeburg", "Hauptbahnhof, Dom, Elbe"],
  ["Freiburg im Breisgau", "Hauptbahnhof, Altstadt, Universität"],
  ["Krefeld", "Hauptbahnhof, Innenstadt, Uerdingen"],
  ["Lübeck", "Hauptbahnhof, Altstadt, Holstentor"],
  ["Oberhausen", "Hauptbahnhof, Centro, Gasometer"],
  ["Erfurt", "Hauptbahnhof, Domplatz, Altstadt"],
  ["Mainz", "Hauptbahnhof, Altstadt, Rheinufer"],
  ["Rostock", "Hauptbahnhof, Warnemünde, Hafen"],
  ["Kassel", "Hauptbahnhof, Wilhelmshöhe, Documenta"],
  ["Hagen", "Hauptbahnhof, Innenstadt, Haspe"],
  ["Hamm", "Hauptbahnhof, Innenstadt, Maximilianpark"],
  ["Saarbrücken", "Hauptbahnhof, Altstadt, Deutsch-Französische Grenze"],
  ["Mülheim an der Ruhr", "Hauptbahnhof, Innenstadt, Ruhr"],
  ["Potsdam", "Hauptbahnhof, Sanssouci, Altstadt"],
  ["Ludwigshafen", "Rheinland-Pfalz, Rhein-Neckar, Bahnhof, Rheinübergang Mannheim"],
  ["Altrip", "Rhein, Fähre, Ludwigshafen-Umland"],
  ["Waldsee", "Rheinauen, Bahnhof, Speyer-Umland"],
  ["Römerberg", "Berghausen, Mechtersheim, Speyer-Süd"],
  ["Berghausen", "Römerberg, Speyer-Süd, Ortsmitte"],
  ["Schwegenheim", "Ortsmitte, Speyer-West, Lingenfeld"],
  ["Bellheim", "Bahnhof, Ortsmitte, Bellheimer Wald"],
  ["Wörth am Rhein", "Daimler-Werk, Rheinbrücke, Bahnhof"],
  ["Jockgrim", "Zehnthaus, Bahnhof, Bienwald"],
  ["Schwetzingen", "Schloss, Bahnhof, Innenstadt"],
  ["Hockenheim", "Ring, Bahnhof, Innenstadt"],
  ["Weinheim", "Bahnhof, Altstadt, Wachenburg"],
  ["Wiesloch", "Bahnhof, Innenstadt, Walldorf-Umland"],
  ["Germersheim", "Festung, Bahnhof, Rhein"],
  ["Haßloch", "Holiday Park, Bahnhof, Ortsmitte"],
  ["Bad Dürkheim", "Kurhaus, Wurstmarkt, Bahnhof"],
  ["Ettlingen", "Schloss, Bahnhof, Albtal"],
  ["Schifferstadt", "Bahnhof, Innenstadt, Rhein-Pfalz-Kreis"],
  ["Mutterstadt", "Bahnhof, Innenstadt, Rhein-Pfalz-Kreis"],
  ["Maxdorf", "Bahnhof, Innenstadt, Rhein-Pfalz-Kreis"],
  ["Limburgerhof", "Bahnhof, BASF-Umland, Rhein-Pfalz-Kreis"],
  ["Oldenburg", "Hauptbahnhof, Innenstadt, Schloss"],
  ["Osnabrück", "Hauptbahnhof, Altstadt, Universität"],
  ["Leverkusen", "Hauptbahnhof, BayArena, Rheinufer"],
  ["Heidelberg", "Altstadt, Uni, Hauptbahnhof"],
  ["Solingen", "Hauptbahnhof, Innenstadt, Müngstener Brücke"],
  ["Herne", "Hauptbahnhof, Innenstadt, Crange"],
  ["Neuss", "Hauptbahnhof, Innenstadt, Rhein"],
  ["Darmstadt", "Hauptbahnhof, Mathildenhöhe, Universität"],
  ["Paderborn", "Hauptbahnhof, Dom, Universität"],
  ["Regensburg", "Hauptbahnhof, Altstadt, Donau"],
  ["Ingolstadt", "Hauptbahnhof, Altstadt, Audi"],
  ["Würzburg", "Hauptbahnhof, Residenz, Festung"],
  ["Fürth", "Hauptbahnhof, Altstadt, Kärwa"],
  ["Wolfsburg", "Hauptbahnhof, Autostadt, Allerpark"],
  ["Ulm", "Hauptbahnhof, Münster, Donau"],
  ["Heilbronn", "Hauptbahnhof, Neckar, Innenstadt"],
  ["Pforzheim", "Hauptbahnhof, Innenstadt, Schmuckwelten"],
  ["Göttingen", "Hauptbahnhof, Innenstadt, Universität"],
  ["Bottrop", "Hauptbahnhof, Tetraeder, Innenstadt"],
  ["Trier", "Hauptbahnhof, Porta Nigra, Mosel"],
  ["Recklinghausen", "Hauptbahnhof, Altstadt, Ruhrfestspielhaus"],
  ["Reutlingen", "Hauptbahnhof, Marktplatz, Achalm"],
  ["Bremerhaven", "Hauptbahnhof, Havenwelten, Fischereihafen"],
  ["Koblenz", "Hauptbahnhof, Deutsches Eck, Rhein"],
  ["Bergisch Gladbach", "Bahnhof, Innenstadt, Bensberg"],
  ["Jena", "Hauptbahnhof, Innenstadt, Universität"],
  ["Remscheid", "Hauptbahnhof, Innenstadt, Müngsten"],
  ["Erlangen", "Hauptbahnhof, Schlossgarten, Universität"],
  ["Moers", "Bahnhof, Schloss, Innenstadt"],
  ["Siegen", "Hauptbahnhof, Oberstadt, Universität"],
  ["Hildesheim", "Hauptbahnhof, Dom, Markt"],
  ["Salzgitter", "Bahnhof, Lebenstedt, Industrie"],
  ["Cottbus", "Hauptbahnhof, Altmarkt, Universität"],
  ["Gütersloh", "Bahnhof, Innenstadt, Theater"],
  ["Kaiserslautern", "Hauptbahnhof, Betzenberg, Innenstadt"],
  ["Schwerin", "Hauptbahnhof, Schloss, Altstadt"],
  ["Witten", "Bahnhof, Ruhr, Innenstadt"],
  ["Gera", "Hauptbahnhof, Innenstadt, Theater"],
  ["Iserlohn", "Bahnhof, Altstadt, Seilersee"],
  ["Zwickau", "Hauptbahnhof, Innenstadt, Automobilmuseum"],
  ["Düren", "Bahnhof, Innenstadt, Rur"],
  ["Esslingen am Neckar", "Bahnhof, Altstadt, Neckar"],
  ["Ratingen", "Bahnhof, Innenstadt, Angerland"],
  ["Flensburg", "Bahnhof, Hafen, Förde"],
  ["Marl", "Bahnhof, Chemiepark, Innenstadt"],
  ["Lünen", "Bahnhof, Lippe, Innenstadt"],
  ["Villingen-Schwenningen", "Bahnhof, Altstadt, Neckar"],
  ["Konstanz", "Bahnhof, Altstadt, Bodensee"],
  ["Velbert", "Bahnhof, Innenstadt, Neviges"],
  ["Minden", "Bahnhof, Dom, Weser"],
  ["Norderstedt", "Bahnhof, Innenstadt, Hamburg-Umland"],
  ["Delmenhorst", "Bahnhof, Innenstadt, Graft"],
  ["Neumünster", "Bahnhof, Innenstadt, Holstenhallen"],
  ["Bamberg", "Bahnhof, Altstadt, Dom"],
  ["Viersen", "Bahnhof, Innenstadt, Süchteln"],
  ["Rheine", "Bahnhof, Ems, Innenstadt"],
  ["Gladbeck", "Bahnhof, Innenstadt, Wittringen"],
  ["Troisdorf", "Bahnhof, Agger, Innenstadt"],
  ["Speyer", "Dom, Bahnhof, Altstadt"],
  ["Landau", "Rathaus, Zoo, Weinstraße, Südpfalz"],
  ["Worms", "Dom, Nibelungenbrücke, Bahnhof"],
  ["Frankenthal", "Bahnhof, Rathaus, Rhein-Pfalz"],
  ["Offenbach am Main", "Bahnhof, Hafen, Main"],
  ["Marburg", "Oberstadt, Schloss, Universität"],
  ["Bayreuth", "Bahnhof, Festspielhaus, Innenstadt"],
  ["Castrop-Rauxel", "Bahnhof, Erin, Innenstadt"],
  ["Lüneburg", "Bahnhof, Altstadt, Ilmenau"],
  ["Dorsten", "Bahnhof, Lippe, Schloss"],
  ["Detmold", "Bahnhof, Hermannsdenkmal, Altstadt"],
  ["Arnsberg", "Bahnhof, Altstadt, Ruhr"],
  ["Lüdenscheid", "Bahnhof, Innenstadt, Versetal"],
  ["Landshut", "Bahnhof, Altstadt, Burg Trausnitz"],
  ["Brandenburg an der Havel", "Bahnhof, Dom, Havel"],
  ["Bocholt", "Bahnhof, Innenstadt, Aa"],
  ["Aschaffenburg", "Bahnhof, Schloss, Main"],
  ["Celle", "Bahnhof, Altstadt, Schloss"],
  ["Kempten (Allgäu)", "Bahnhof, Altstadt, Iller"],
  ["Fulda", "Bahnhof, Dom, Barockviertel"],
  ["Dinslaken", "Bahnhof, Innenstadt, Rotbach"],
  ["Rüsselsheim am Main", "Bahnhof, Opel, Main"],
  ["Kerpen", "Bahnhof, Innenstadt, Sindorf"],
  ["Stolberg (Rheinland)", "Bahnhof, Altstadt, Kupferhof"],
  ["Rosenheim", "Bahnhof, Innenstadt, Mangfall"],
  ["Neubrandenburg", "Bahnhof, Tollensesee, Altstadt"],
  ["Herten", "Bahnhof, Schloss, Innenstadt"],
  ["Wesel", "Bahnhof, Rhein, Zitadelle"],
  ["Stralsund", "Bahnhof, Altstadt, Hafen"],
  ["Offenburg", "Bahnhof, Innenstadt, Kinzig"],
  ["Friedrichshafen", "Bahnhof, Bodensee, Messe"],
  ["Görlitz", "Bahnhof, Altstadt, Neiße"],
  ["Hilden", "Bahnhof, Innenstadt, Itter"],
  ["Sankt Augustin", "Bahnhof, Hochschule, Sieg"],
  ["Euskirchen", "Bahnhof, Innenstadt, Erft"],
  ["Schwäbisch Gmünd", "Bahnhof, Altstadt, Rems"],
  ["Grevenbroich", "Bahnhof, Erft, Innenstadt"],
  ["Neu-Ulm", "Bahnhof, Donau, Innenstadt"],
  ["Hürth", "Bahnhof, Efferen, Rhein-Erft"],
  ["Hameln", "Bahnhof, Rattenfänger, Weser"],
  ["Baden-Baden", "Bahnhof, Kurhaus, Lichtentaler Allee"],
  ["Bad Homburg vor der Höhe", "Bahnhof, Kurpark, Schloss"],
  ["Schweinfurt", "Bahnhof, Main, Innenstadt"],
  ["Neustadt an der Weinstraße", "Bahnhof, Altstadt, Weinstraße"],
  ["Passau", "Bahnhof, Dreiflüssestadt, Dom"],
  ["Wetzlar", "Bahnhof, Altstadt, Lahn"],
  ["Cuxhaven", "Bahnhof, Hafen, Wattenmeer"],
  ["Pulheim", "Bahnhof, Brauweiler, Rhein-Erft"],
  ["Ravensburg", "Bahnhof, Altstadt, Oberschwaben"],
  ["Kleve", "Bahnhof, Schwanenburg, Niederrhein"],
  ["Gießen", "Bahnhof, Universität, Lahn"],
  ["Unna", "Bahnhof, Hellweg, Innenstadt"],
  ["Goslar", "Bahnhof, Altstadt, Kaiserpfalz"],
];

/** Neighbor / Europe: country pages + major cities */
const COUNTRIES = [
  {
    slug: "deutschland",
    name: "Deutschland",
    country: "DE",
    type: "country",
    landmarks: "bundesweit — Großstädte und Regionen",
    note: "taxameter",
  },
  {
    slug: "frankreich",
    name: "Frankreich",
    country: "FR",
    type: "country",
    landmarks: "Paris, Straßburg, Grenzregion",
    note: "local",
  },
  {
    slug: "spanien",
    name: "Spanien",
    country: "ES",
    type: "country",
    landmarks: "Madrid, Barcelona, Costa",
    note: "local",
  },
  {
    slug: "luxemburg",
    name: "Luxemburg",
    country: "LU",
    type: "country",
    landmarks: "Luxemburg-Stadt, Grenzverkehr",
    note: "local",
  },
  {
    slug: "belgien",
    name: "Belgien",
    country: "BE",
    type: "country",
    landmarks: "Brüssel, Antwerpen, Lüttich",
    note: "local",
  },
  {
    slug: "niederlande",
    name: "Niederlande",
    country: "NL",
    type: "country",
    landmarks: "Amsterdam, Rotterdam, Grenzregion",
    note: "local",
  },
  {
    slug: "oesterreich",
    name: "Österreich",
    country: "AT",
    type: "country",
    landmarks: "Wien, Salzburg, Innsbruck",
    note: "local",
  },
  {
    slug: "schweiz",
    name: "Schweiz",
    country: "CH",
    type: "country",
    landmarks: "Zürich, Basel, Genf",
    note: "local",
  },
  {
    slug: "polen",
    name: "Polen",
    country: "PL",
    type: "country",
    landmarks: "Warschau, Krakau, Grenzregion",
    note: "local",
  },
  {
    slug: "tschechien",
    name: "Tschechien",
    country: "CZ",
    type: "country",
    landmarks: "Prag, Brünn, Grenzregion",
    note: "local",
  },
  {
    slug: "daenemark",
    name: "Dänemark",
    country: "DK",
    type: "country",
    landmarks: "Kopenhagen, Grenzregion",
    note: "local",
  },
  {
    slug: "italien",
    name: "Italien",
    country: "IT",
    type: "country",
    landmarks: "Rom, Mailand, Südtirol-Nähe",
    note: "local",
  },
  {
    slug: "finnland",
    name: "Finnland",
    country: "FI",
    type: "country",
    landmarks: "Helsinki, Tampere, Turku",
    note: "local",
  },
  {
    slug: "schweden",
    name: "Schweden",
    country: "SE",
    type: "country",
    landmarks: "Stockholm, Göteborg, Malmö",
    note: "local",
  },
  {
    slug: "norwegen",
    name: "Norwegen",
    country: "NO",
    type: "country",
    landmarks: "Oslo, Bergen, Grenzregion",
    note: "local",
  },
  {
    slug: "portugal",
    name: "Portugal",
    country: "PT",
    type: "country",
    landmarks: "Lissabon, Porto, Algarve",
    note: "local",
  },
  {
    slug: "irland",
    name: "Irland",
    country: "IE",
    type: "country",
    landmarks: "Dublin, Cork, Galway",
    note: "local",
  },
  {
    slug: "vereinigtes-koenigreich",
    name: "Vereinigtes Königreich",
    country: "GB",
    type: "country",
    landmarks: "London, Manchester, Edinburgh",
    note: "local",
  },
];

const FOREIGN_CITIES = [
  ["Paris", "FR", "Frankreich", "Garde du Nord, Tour Eiffel, Flughäfen"],
  ["Straßburg", "FR", "Frankreich", "Bahnhof, Altstadt, Europaviertel"],
  ["Lyon", "FR", "Frankreich", "Part-Dieu, Altstadt, Flughafen"],
  ["Marseille", "FR", "Frankreich", "Bahnhof Saint-Charles, Hafen, Altstadt"],
  ["Madrid", "ES", "Spanien", "Atocha, Zentrum, Flughafen"],
  ["Barcelona", "ES", "Spanien", "Sants, Ramblas, Flughafen"],
  ["Valencia", "ES", "Spanien", "Bahnhof, Zentrum, Hafen"],
  ["Luxemburg-Stadt", "LU", "Luxemburg", "Bahnhof, Kirchberg, Altstadt"],
  ["Brüssel", "BE", "Belgien", "Midi, Europaviertel, Altstadt"],
  ["Antwerpen", "BE", "Belgien", "Centraal, Hafen, Altstadt"],
  ["Amsterdam", "NL", "Niederlande", "Centraal, Schiphol, Innenstadt"],
  ["Rotterdam", "NL", "Niederlande", "Centraal, Hafen, Innenstadt"],
  ["Maastricht", "NL", "Niederlande", "Bahnhof, Altstadt, Grenzverkehr"],
  ["Wien", "AT", "Österreich", "Hauptbahnhof, Innere Stadt, Flughafen"],
  ["Salzburg", "AT", "Österreich", "Hauptbahnhof, Altstadt, Flughafen"],
  ["Innsbruck", "AT", "Österreich", "Hauptbahnhof, Altstadt, Flughafen"],
  ["Zürich", "CH", "Schweiz", "Hauptbahnhof, Flughafen, Innenstadt"],
  ["Basel", "CH", "Schweiz", "Bahnhof SBB, Messe, Rhein"],
  ["Genf", "CH", "Schweiz", "Cornavin, Flughafen, See"],
  ["Warschau", "PL", "Polen", "Zentralbahnhof, Altstadt, Flughafen"],
  ["Krakau", "PL", "Polen", "Hauptbahnhof, Altstadt, Flughafen"],
  ["Prag", "CZ", "Tschechien", "Hauptbahnhof, Altstadt, Flughafen"],
  ["Kopenhagen", "DK", "Dänemark", "Hauptbahnhof, Innenstadt, Flughafen"],
  ["Mailand", "IT", "Italien", "Centrale, Dom, Flughäfen"],
  ["Rom", "IT", "Italien", "Termini, Zentrum, Flughäfen"],
  ["Helsinki", "FI", "Finnland", "Hauptbahnhof, Hafen, Flughafen"],
  ["Stockholm", "SE", "Schweden", "Central, Gamla Stan, Flughafen"],
  ["Oslo", "NO", "Norwegen", "Central, Innenstadt, Flughafen"],
  ["Lissabon", "PT", "Portugal", "Santa Apolónia, Zentrum, Flughafen"],
  ["Dublin", "IE", "Irland", "Heuston, Zentrum, Flughafen"],
  ["London", "GB", "Vereinigtes Königreich", "Kings Cross, Zentrum, Flughäfen"],
];

const SPECIAL = {
  speyer: {
    title: "Taxi – Mietwagen in Speyer | Dom, Bahnhof, Altstadt | Luckys Taxi",
    desc:
      "Taxi in Speyer online bestellen: Dom, Hauptbahnhof, Altstadt, Technik-Museum. Sofort oder Termin — Preis nach Taxameter. Luckys Taxi App von Code & Grow Speyer.",
    h1: "Taxi – Mietwagen in Speyer",
    guest:
      "Taxi in Speyer online bestellen: Abholadresse am Dom, Hauptbahnhof, in der Altstadt oder am Technik-Museum eintragen — Sofortfahrt oder Termin. Den Fahrpreis zeigt das Taxameter; Zahlung bar beim Fahrer. Auf dem iPhone die Luckys Taxi App, sonst die Web-Buchung unter luckystaxiapp.de/book.html. Firmensitz der Plattform: Speyer (Asternweg 21).",
    operator:
      "Code & Grow (Firmensitz Speyer, Asternweg 21) vermietet Luckys Taxi App an Betriebe in Speyer und der Metropolregion Rhein-Neckar: Online-Buchung, Browser-Leitstelle und QR unter Ihrem Firmennamen — parallel zur städtischen Zentrale. Ab 9,90 €/Monat pro Fahrzeug, 14 Tage testen.",
    faqExtra: {
      q: "Wie bestelle ich schnell ein Taxi in Speyer?",
      a: "Buchung unter luckystaxiapp.de/book.html mit Abholadresse in Speyer — oder Luckys Taxi App im App Store (iPhone). Sofort oder Termin wählen; Preis nach Taxameter, bar beim Fahrer. Lokale Partner-Betriebe erscheinen unter ihrem Namen, sobald sie angebunden sind.",
    },
    localHtml: `<section class="city-block" style="margin-bottom:1.25rem">
      <h2>Typische Taxi-Ziele in Speyer</h2>
      <ul>
        <li><strong>Speyer Hauptbahnhof</strong> — Anschluss ICE/RE und Taxi zur Altstadt</li>
        <li><strong>Kaiserdom Speyer</strong> — UNESCO-Welterbe, Touristen und Tagesgäste</li>
        <li><strong>Technik-Museum Speyer</strong> — An-/Abreise zu Events und Ausstellungen</li>
        <li><strong>Altstadt &amp; Maximilianstraße</strong> — Hotels, Gastronomie, Abendtermine</li>
        <li><strong>Rheinauen / Waldsee</strong> — Umlandfahrten in der Region</li>
      </ul>
      <p>Online buchen: <a href="../book.html">luckystaxiapp.de/book.html</a> · Betriebe: <a href="../onboard.html">Partner werden</a></p>
    </section>`,
    orgAddress: true,
    geo: { lat: 49.3172, lng: 8.4311 },
  },
  mannheim: {
    guest:
      "Abend in den Quadraten, Anschluss am Hauptbahnhof oder Fahrt nach Käfertal und Feudenheim: In der Buchung trägst du die Mannheimer Adresse ein und wählst Sofort oder Termin. Der Preis kommt vom Taxameter — bar beim Fahrer. iPhone: Luckys Taxi App im App Store; sonst Browser unter luckystaxiapp.de/book.html.",
    operator:
      "In Mannheim kennt man die große Taxizentrale — vielen Betrieben fehlt trotzdem ein eigener digitaler Kanal. Luckys Taxi App liefert Online-Buchung, Leitstelle und QR unter Ihrem Firmennamen für Stammkunden und Hotels — ohne die Zentrale abzuschalten. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  ludwigshafen: {
    guest:
      "In Ludwigshafen (Rheinland-Pfalz, Metropolregion Rhein-Neckar) und dem Umland — Altrip, Schifferstadt, Mutterstadt, Limburgerhof, Maxdorf, Waldsee — buchst du online, sobald ein Partner-Betrieb angebunden ist. Abholadresse und Zeit angeben; Preis nach Taxameter. iPhone-App im App Store, sonst Web-Buchung.",
    operator:
      "Ludwigshafen liegt mitten in der Metropolregion Rhein-Neckar. Betriebe in der Stadt und im Rhein-Pfalz-Kreis (Altrip, Schifferstadt, Mutterstadt, Limburgerhof, Maxdorf, Waldsee) mieten Online-Buchung, Leitstelle und QR unter ihrem Namen — parallel zur Zentrale. Ab 9,90 €/Monat pro Fahrzeug, Anfrage unter onboard.html.",
  },
  heidelberg: {
    guest:
      "Altstadt, Uni oder Hauptbahnhof in Heidelberg: Abholadresse online angeben und Sofort oder Termin wählen. Preis nach Taxameter. iPhone: Luckys Taxi App im App Store; Android und Desktop über die Web-Buchung.",
    operator:
      "Für Taxi-Betriebe in Heidelberg und der Rhein-Neckar-Region: eigene Online-Buchung und Leitstelle unter Ihrem Namen, QR für Hotels und Praxen — ab 9,90 €/Monat pro Fahrzeug, monatlich kündbar.",
  },
  worms: {
    guest:
      "Dom, Nibelungenbrücke oder Bahnhof Worms: online bestellen, sobald ein Partner aktiv ist. Taxameter-Preis, bar beim Fahrer. iPhone-App im App Store oder Buchung im Browser.",
    operator:
      "Taxibetriebe in Worms und Umgebung holen sich mit Luckys Taxi App einen digitalen Zusatzkanal neben Funk und Telefon — Buchung, Leitstelle, QR. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  frankenthal: {
    guest:
      "In Frankenthal (Rhein-Pfalz) online bestellen, sobald ein Partner-Betrieb angebunden ist. Abholort und Zeit angeben; Preis nach Taxameter. App Store (iPhone) oder Web-Buchung.",
    operator:
      "Betriebe in Frankenthal und der Metropolregion Rhein-Neckar: Plattform mieten für Online-Buchung und Leitstelle unter Ihrem Firmennamen. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  landau: {
    guest:
      "Landau in der Pfalz — Rathaus, Zoo, Weinstraße: online buchen, wenn ein Partner aktiv ist. Taxameter-Preis. Luckys Taxi App im App Store (iPhone) oder im Browser.",
    operator:
      "Für Betriebe in Landau und der Südpfalz: digitale Leitstelle und Fahrgast-Buchung unter Ihrem Namen. Ab 9,90 €/Monat pro Fahrzeug, 14 Tage testen.",
  },
  "neustadt-an-der-weinstrasse": {
    guest:
      "Neustadt an der Weinstraße: Bahnhof, Altstadt, Weinstraße — online bestellen, sobald ein Partner angebunden ist. iPhone-App oder Web-Buchung; Preis nach Taxameter.",
    operator:
      "Taxi-Betriebe in Neustadt und an der Weinstraße: Online-Buchung, Leitstelle und QR unter Ihrem Namen — parallel zur Zentrale. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  altrip: {
    guest:
      "Altrip am Rhein (bei Ludwigshafen): online bestellen, wenn ein Partner-Betrieb aktiv ist. Web-Buchung oder iPhone-App; Preis nach Taxameter.",
    operator:
      "Betriebe im Rhein-Pfalz-Kreis um Altrip: Luckys Taxi App als gemietete Software — Buchung und Leitstelle unter Ihrem Namen. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  schifferstadt: {
    guest:
      "Schifferstadt in der Metropolregion Rhein-Neckar: online buchen, sobald ein Partner angebunden ist. App Store (iPhone) oder Browser.",
    operator:
      "Taxibetriebe in Schifferstadt: digitaler Buchungskanal und Leitstelle unter Ihrem Firmennamen. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  mutterstadt: {
    guest:
      "Mutterstadt bei Ludwigshafen: Abholung online anfragen, wenn ein Partner aktiv ist. Taxameter-Preis; iPhone-App oder Web.",
    operator:
      "Für Betriebe in Mutterstadt und Umgebung: Plattform mieten — Online-Buchung und QR für Stammkunden. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  limburgerhof: {
    guest:
      "Limburgerhof (Rhein-Pfalz): online bestellen, sobald ein Partner-Betrieb angebunden ist. Luckys Taxi App im App Store oder Web-Buchung.",
    operator:
      "Betriebe in Limburgerhof: eigene digitale Buchung und Leitstelle unter Ihrem Namen. Ab 9,90 €/Monat pro Fahrzeug, monatlich kündbar.",
  },
  waldsee: {
    guest:
      "Waldsee bei Speyer / Rheinauen: online buchen, wenn ein Partner aktiv ist. Preis nach Taxameter; App oder Browser.",
    operator:
      "Taxibetriebe in Waldsee und Speyer-Umland: Luckys Taxi App mieten — Buchung, Leitstelle, QR. Firmensitz der Plattform: Speyer. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  roemerberg: {
    guest:
      "Römerberg südlich von Speyer, mit Berghausen und Mechtersheim: online buchen, wenn ein Partner aktiv ist. Preis nach Taxameter; iPhone-App oder Browser.",
    operator:
      "Taxibetriebe in Römerberg und Speyer-Süd: Buchung, Leitstelle und QR unter Ihrem Namen. Firmensitz der Plattform: Speyer. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  berghausen: {
    guest:
      "Berghausen, Ortsteil von Römerberg direkt südlich von Speyer: online bestellen, sobald ein Partner angebunden ist. Taxameter-Preis; App oder Web.",
    operator:
      "Betriebe in Berghausen und Römerberg: eigene digitale Buchung und Leitstelle. Ab 9,90 €/Monat pro Fahrzeug, monatlich kündbar.",
  },
  schwegenheim: {
    guest:
      "Schwegenheim westlich von Speyer, Richtung Lingenfeld: online buchen, wenn ein Partner aktiv ist. iPhone-App oder Web-Buchung; Preis nach Taxameter.",
    operator:
      "Taxibetriebe in Schwegenheim und der Südpfalz vor Speyer: Plattform mieten — Online-Buchung und QR. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  bellheim: {
    guest:
      "Bellheim zwischen Speyer und Germersheim: Bahnhof und Ortsmitte online anfragen, sobald ein Partner angebunden ist. Preis nach Taxameter.",
    operator:
      "Betriebe in Bellheim: Leitstelle und Fahrgast-Buchung unter Ihrem Namen, parallel zur Zentrale. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  "woerth-am-rhein": {
    guest:
      "Wörth am Rhein — Daimler-Werk, Rheinbrücke, Bahnhof: online bestellen, wenn ein Partner aktiv ist. Taxameter-Preis; iPhone-App oder Browser.",
    operator:
      "Taxi-Betriebe in Wörth am Rhein und am Rheinübergang nach Karlsruhe: digitale Buchung und Leitstelle. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  jockgrim: {
    guest:
      "Jockgrim bei Wörth am Rhein, Zehnthaus und Bienwald: online buchen, sobald ein Partner angebunden ist. Preis nach Taxameter.",
    operator:
      "Betriebe in Jockgrim und Wörth: eigene Online-Buchung und QR für Stammkunden. Ab 9,90 €/Monat pro Fahrzeug, monatlich kündbar.",
  },
  schwetzingen: {
    guest:
      "Schwetzingen — Schloss, Bahnhof, Innenstadt: online bestellen, sobald ein Partner angebunden ist. Taxameter-Preis; iPhone-App oder Web-Buchung.",
    operator:
      "Taxibetriebe in Schwetzingen und der Metropolregion Rhein-Neckar: digitale Buchung und Leitstelle unter Ihrem Namen. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  hockenheim: {
    guest:
      "Hockenheim — Ring, Bahnhof, Innenstadt: online buchen, wenn ein Partner aktiv ist. Preis nach Taxameter; App Store (iPhone) oder Browser.",
    operator:
      "Betriebe in Hockenheim und am Hockenheimring: Online-Buchung, Leitstelle und QR. Ab 9,90 €/Monat pro Fahrzeug, monatlich kündbar.",
  },
  weinheim: {
    guest:
      "Weinheim an der Bergstraße — Bahnhof, Altstadt, Wachenburg: online anfragen, sobald ein Partner angebunden ist. Taxameter-Preis.",
    operator:
      "Taxi-Betriebe in Weinheim und an der Bergstraße: Plattform mieten für Buchung und Leitstelle. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  wiesloch: {
    guest:
      "Wiesloch und Walldorf-Umland: online bestellen, wenn ein Partner aktiv ist. iPhone-App oder Web; Preis nach Taxameter.",
    operator:
      "Betriebe in Wiesloch und Walldorf: eigene digitale Buchung und QR für Stammkunden. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  germersheim: {
    guest:
      "Germersheim — Festung, Bahnhof, Rhein: online buchen, sobald ein Partner angebunden ist. Taxameter-Preis; App oder Browser.",
    operator:
      "Taxibetriebe in Germersheim und der Südpfalz: Leitstelle und Fahrgast-Buchung unter Ihrem Namen. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  hassloch: {
    guest:
      "Haßloch — Holiday Park, Bahnhof, Ortsmitte: online bestellen, wenn ein Partner aktiv ist. Preis nach Taxameter.",
    operator:
      "Betriebe in Haßloch und Umgebung: Online-Buchung und Leitstelle unter Ihrem Firmennamen. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  "bad-duerkheim": {
    guest:
      "Bad Dürkheim — Kurhaus, Wurstmarkt, Bahnhof: online anfragen, sobald ein Partner angebunden ist. Taxameter-Preis; iPhone-App oder Web.",
    operator:
      "Taxi-Betriebe in Bad Dürkheim und an der Weinstraße: digitale Buchung parallel zur Zentrale. Ab 9,90 €/Monat pro Fahrzeug.",
  },
  ettlingen: {
    guest:
      "Ettlingen bei Karlsruhe — Schloss, Bahnhof, Albtal: online buchen, wenn ein Partner aktiv ist. Preis nach Taxameter.",
    operator:
      "Betriebe in Ettlingen und Karlsruhe-Süd: Plattform mieten — Buchung, Leitstelle, QR. Ab 9,90 €/Monat pro Fahrzeug, monatlich kündbar.",
  },
};

function buildLocations() {
  const seen = new Set();
  const list = [];

  function add(loc) {
    if (seen.has(loc.slug)) return;
    seen.add(loc.slug);
    list.push(loc);
  }

  for (const c of COUNTRIES) {
    add({
      slug: c.slug,
      name: c.name,
      country: c.country,
      countryName: c.name,
      type: "country",
      landmarks: c.landmarks,
      note: c.note,
    });
  }

  for (const [name, landmarks] of DE_CITIES) {
    const slug = slugify(name.replace(/\(.*?\)/g, "").trim());
    add({
      slug,
      name,
      country: "DE",
      countryName: "Deutschland",
      type: "city",
      landmarks,
      note: "taxameter",
    });
  }

  for (const [name, country, countryName, landmarks] of FOREIGN_CITIES) {
    add({
      slug: slugify(name),
      name,
      country,
      countryName,
      type: "city",
      landmarks,
      note: "local",
    });
  }

  return list.sort((a, b) => {
    if (a.country !== b.country) {
      if (a.country === "DE") return -1;
      if (b.country === "DE") return 1;
      return a.countryName.localeCompare(b.countryName, "de");
    }
    if (a.type !== b.type) return a.type === "country" ? -1 : 1;
    return a.name.localeCompare(b.name, "de");
  });
}

function payPhrase(loc) {
  if (loc.note === "taxameter") {
    return "Der Fahrpreis steht auf dem Taxameter — Zahlung bar beim Fahrer, ohne Reservierungsgebühr in der App.";
  }
  return "Der Preis richtet sich nach dem lokalen Tarif bzw. Taxameter vor Ort — Zahlung nach Absprache mit dem Partner-Betrieb.";
}

function guestText(loc) {
  if (SPECIAL[loc.slug]?.guest) return SPECIAL[loc.slug].guest;
  if (loc.type === "country") {
    return `Luckys Taxi App verbindet Fahrgäste und Taxi-Betriebe in ${loc.name}. Ob ${loc.landmarks}: Du gibst die Abholadresse online ein und buchst über die Plattform. ${payPhrase(loc)} Wo noch kein Partner aktiv ist, wächst das Netz mit neuen Betrieben — Anfragen sind willkommen.`;
  }
  return `In ${loc.name} (${loc.countryName}) buchst du online: ${loc.landmarks}. Abholadresse und Zeit angeben. iPhone: Luckys Taxi App im App Store; sonst Browser oder Home-Bildschirm. ${payPhrase(loc)}`;
}

function operatorText(loc) {
  if (SPECIAL[loc.slug]?.operator) return SPECIAL[loc.slug].operator;
  if (loc.type === "country") {
    return `Taxi-Betriebe in ${loc.name} holen sich mit Luckys Taxi App einen eigenen digitalen Kanal: Online-Buchung, Browser-Leitstelle und QR-Code unter Ihrem Firmennamen — ab 9,90 €/Monat pro Fahrzeug, monatlich kündbar. Ideal für Stammkunden, Hotels und Firmenfahrten neben Funk und Telefon.`;
  }
  return `Für Taxi-Betriebe in ${loc.name}: Fahrgäste bestellen unter Ihrem Namen. Sie sehen Anfragen in der Leitstelle und weisen Ihre Fahrer zu — parallel zur klassischen Zentrale. Ab 9,90 €/Monat pro Fahrzeug (2 Autos 18,90 €), monatlich kündbar.`;
}

function heroSub(loc) {
  if (loc.type === "country") {
    return `Online bestellen in ${loc.name} (${loc.landmarks}) — oder als Betrieb Ihre eigene digitale Leitstelle nutzen.`;
  }
  return `Online bestellen rund um ${loc.landmarks} — oder als Betrieb Ihre eigene digitale Leitstelle nutzen.`;
}

/** Regionale Nachbarn zuerst (Klickpfade Rhein-Neckar / Firmensitz Speyer). */
const NEARBY = {
  speyer: [
    "ludwigshafen",
    "mannheim",
    "landau",
    "worms",
    "frankenthal",
    "heidelberg",
    "neustadt-an-der-weinstrasse",
    "altrip",
    "waldsee",
    "schifferstadt",
  ],
  landau: [
    "speyer",
    "neustadt-an-der-weinstrasse",
    "kaiserslautern",
    "karlsruhe",
    "ludwigshafen",
    "worms",
  ],
  worms: [
    "speyer",
    "frankenthal",
    "ludwigshafen",
    "mannheim",
    "mainz",
    "landau",
  ],
  frankenthal: [
    "ludwigshafen",
    "worms",
    "mannheim",
    "speyer",
    "schifferstadt",
    "altrip",
  ],
  "offenbach-am-main": [
    "frankfurt-am-main",
    "mainz",
    "wiesbaden",
    "darmstadt",
  ],
  marburg: ["giessen", "frankfurt-am-main", "wetzlar", "kassel", "fulda"],
  mannheim: [
    "ludwigshafen",
    "speyer",
    "heidelberg",
    "altrip",
    "schifferstadt",
    "limburgerhof",
    "frankfurt-am-main",
    "worms",
    "frankenthal",
  ],
  ludwigshafen: [
    "altrip",
    "schifferstadt",
    "mutterstadt",
    "limburgerhof",
    "maxdorf",
    "waldsee",
    "speyer",
    "mannheim",
    "frankenthal",
    "worms",
  ],
  altrip: [
    "ludwigshafen",
    "mannheim",
    "speyer",
    "schifferstadt",
    "mutterstadt",
    "limburgerhof",
    "waldsee",
    "maxdorf",
  ],
  waldsee: [
    "speyer",
    "ludwigshafen",
    "schifferstadt",
    "altrip",
    "mutterstadt",
    "limburgerhof",
    "maxdorf",
    "mannheim",
  ],
  schifferstadt: [
    "ludwigshafen",
    "mutterstadt",
    "speyer",
    "waldsee",
    "limburgerhof",
    "altrip",
    "maxdorf",
    "mannheim",
  ],
  mutterstadt: [
    "ludwigshafen",
    "schifferstadt",
    "limburgerhof",
    "maxdorf",
    "altrip",
    "waldsee",
    "speyer",
    "mannheim",
  ],
  maxdorf: [
    "ludwigshafen",
    "mutterstadt",
    "limburgerhof",
    "schifferstadt",
    "altrip",
    "waldsee",
    "speyer",
    "mannheim",
  ],
  limburgerhof: [
    "ludwigshafen",
    "mutterstadt",
    "schifferstadt",
    "maxdorf",
    "altrip",
    "waldsee",
    "speyer",
    "mannheim",
  ],
  heidelberg: [
    "speyer",
    "mannheim",
    "ludwigshafen",
    "karlsruhe",
    "frankfurt-am-main",
  ],
  karlsruhe: ["bruchsal", "bretten", "speyer", "mannheim", "heidelberg", "ludwigshafen", "baden-baden"],
  bruchsal: ["karlsruhe", "bretten", "heidelberg", "speyer", "mannheim", "pforzheim"],
  bretten: ["bruchsal", "karlsruhe", "pforzheim", "heidelberg", "speyer"],
  roemerberg: [
    "berghausen",
    "speyer",
    "schwegenheim",
    "schifferstadt",
    "bellheim",
    "waldsee",
    "woerth-am-rhein",
  ],
  berghausen: [
    "roemerberg",
    "speyer",
    "schwegenheim",
    "schifferstadt",
    "bellheim",
    "waldsee",
  ],
  schwegenheim: [
    "speyer",
    "roemerberg",
    "berghausen",
    "bellheim",
    "schifferstadt",
    "woerth-am-rhein",
    "jockgrim",
  ],
  bellheim: [
    "speyer",
    "schwegenheim",
    "woerth-am-rhein",
    "jockgrim",
    "roemerberg",
    "berghausen",
    "landau",
  ],
  "woerth-am-rhein": [
    "jockgrim",
    "bellheim",
    "karlsruhe",
    "speyer",
    "schwegenheim",
    "roemerberg",
  ],
  jockgrim: [
    "woerth-am-rhein",
    "bellheim",
    "speyer",
    "karlsruhe",
    "schwegenheim",
    "landau",
  ],
  "neustadt-an-der-weinstrasse": [
    "speyer",
    "ludwigshafen",
    "schifferstadt",
    "mannheim",
    "kaiserslautern",
  ],
  kaiserslautern: ["speyer", "ludwigshafen", "neustadt-an-der-weinstrasse", "mainz"],
  mainz: ["speyer", "frankfurt-am-main", "ludwigshafen", "mannheim"],
  "frankfurt-am-main": ["speyer", "mannheim", "heidelberg", "mainz"],
};

function relatedLinks(loc, all) {
  const bySlug = new Map(all.map((x) => [x.slug, x]));
  const sameCountry = all.filter(
    (x) => x.country === loc.country && x.slug !== loc.slug
  );
  const countries = all.filter((x) => x.type === "country" && x.slug !== loc.slug);
  const picks = [];
  const seen = new Set();

  function add(slugOrLoc) {
    if (picks.length >= 8) return;
    const x = typeof slugOrLoc === "string" ? bySlug.get(slugOrLoc) : slugOrLoc;
    if (!x || x.slug === loc.slug || seen.has(x.slug)) return;
    seen.add(x.slug);
    picks.push(x);
  }

  for (const slug of NEARBY[loc.slug] || []) add(slug);
  for (const x of sameCountry) add(x);
  if (picks.length < 6) {
    for (const x of countries) add(x);
  }
  return picks;
}

function countryCityTitle(loc, all) {
  if (loc.country === "DE") return "Berlin, Hamburg, München";
  const names = all
    .filter((x) => x.type === "city" && x.country === loc.country)
    .map((x) => x.name);
  const known = new Set(names);
  const ordered = loc.landmarks
    .split(",")
    .map((s) => s.trim())
    .filter((s) => known.has(s));
  for (const name of names) {
    if (!ordered.includes(name)) ordered.push(name);
  }
  return ordered.join(", ");
}

function saleBanner(loc) {
  const banners = {
    italien:
      'Due app finite in vendita. Software taxi 45.000 €, software negozio 30.000 €. Solo le app e il codice. <a class="btn" href="../verkauf-it.html">Offerta in italiano</a>',
    frankreich:
      'Deux applications à vendre. Logiciel taxi 45&nbsp;000&nbsp;€, logiciel boutique 30&nbsp;000&nbsp;€. <a class="btn" href="../verkauf-fr.html">Offre en français</a>',
    belgien:
      'Deux applications à vendre / twee apps te koop. <a class="btn" href="../verkauf-fr.html">Français</a> <a class="btn secondary" href="../verkauf-nl.html">Nederlands</a>',
    luxemburg:
      'Deux applications à vendre au Luxembourg. <a class="btn" href="../verkauf-fr.html">Français</a> <a class="btn secondary" href="../verkauf.html">Deutsch</a>',
    niederlande:
      'Twee apps te koop. Taxisoftware 45.000 €, winkelsoftware 30.000 €. <a class="btn" href="../verkauf-nl.html">Aanbod in het Nederlands</a>',
    oesterreich:
      'Zwei fertige Apps zu verkaufen, für Österreich. <a class="btn" href="../verkauf.html">Angebot auf Deutsch</a>',
    schweiz:
      'Zwei fertige Apps zu verkaufen, für die Schweiz. <a class="btn" href="../verkauf.html">Deutsch</a> <a class="btn secondary" href="../verkauf-fr.html">Français</a> <a class="btn secondary" href="../verkauf-it.html">Italiano</a>',
  };
  const html = banners[loc.slug];
  if (!html) return "";
  return `    <section class="city-faq" id="apps-verkauf">
      <h2>Apps zu verkaufen</h2>
      <p>${html}</p>
    </section>
`;
}

function renderPage(loc, all) {
  const url = `${BASE}/staedte/${loc.slug}.html`;
  const special = SPECIAL[loc.slug] || {};
  const isRn = RN_SLUGS.has(loc.slug);
  const title =
    special.title ||
    (loc.type === "country"
      ? `Taxi – Mietwagen in ${loc.name} | ${countryCityTitle(loc, all)} | Luckys Taxi App`
      : isRn
        ? `Taxi – Mietwagen in ${loc.name} | ${loc.landmarks.split(",")[0].trim()} | Luckys Taxi`
        : `Taxi – Mietwagen in ${loc.name} | Luckys Taxi App`);
  const desc =
    special.desc ||
    (isRn
      ? `Taxi in ${loc.name} online bestellen — ${loc.landmarks}. Sofort oder Termin, Preis nach Taxameter. Luckys Taxi App · Rhein-Neckar.`
      : loc.type === "country"
        ? `Taxi in ${loc.name} online bestellen — ${loc.landmarks}. Für Taxi-Betriebe: Leitstelle und Fahrgast-App ab 9,90 €/Monat pro Fahrzeug.`
        : `Taxi in ${loc.name} online bestellen — ${loc.landmarks}. Bar bzw. nach lokalem Tarif. Taxi-Betriebe: eigene Leitstelle ab 9,90 €/Monat pro Fahrzeug.`);
  const h1 = special.h1 || `Taxi – Mietwagen in ${loc.name}`;

  const areaType = loc.type === "country" ? "Country" : "City";
  const orgBlock = special.orgAddress
    ? `,
          "address": {
            "@type": "PostalAddress",
            "streetAddress": "Asternweg 21",
            "addressLocality": "Speyer",
            "postalCode": "67346",
            "addressCountry": "DE"
          }${
            special.geo
              ? `,
          "geo": {
            "@type": "GeoCoordinates",
            "latitude": ${special.geo.lat},
            "longitude": ${special.geo.lng}
          }`
              : ""
          }`
    : "";

  const localBusinessNode =
    loc.slug === "speyer"
      ? `,
      {
        "@type": "LocalBusiness",
        "@id": "${BASE}/#localbusiness",
        "name": "Code & Grow — Luckys Taxi App",
        "url": "${BASE}/",
        "image": "${BASE}/icon-taxi-512.png",
        "telephone": "",
        "address": {
          "@type": "PostalAddress",
          "streetAddress": "Asternweg 21",
          "addressLocality": "Speyer",
          "postalCode": "67346",
          "addressCountry": "DE"
        },
        "geo": {
          "@type": "GeoCoordinates",
          "latitude": 49.3172,
          "longitude": 8.4311
        },
        "areaServed": [
          { "@type": "City", "name": "Speyer" },
          { "@type": "AdministrativeArea", "name": "Metropolregion Rhein-Neckar" }
        ],
        "priceRange": "ab 9,90 €/Monat pro Fahrzeug"
      }`
      : "";

  const breadcrumbNode = `,
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Start",
            "item": "${BASE}/"
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "Städte & Länder",
            "item": "${BASE}/staedte/"
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": ${escJson(loc.name)},
            "item": ${escJson(url)}
          }
        ]
      }`;

  const faqExtra = special.faqExtra;
  const faqs = [
    {
      q: `Wie bestelle ich ein Taxi in ${loc.name}?`,
      a: `Auf luckystaxiapp.de/book.html Abholadresse in ${loc.name} und Zeit angeben — oder auf dem iPhone die Luckys Taxi App aus dem App Store. ${payPhrase(loc)}`,
    },
    {
      q: `Was kostet Luckys Taxi App für Betriebe in ${loc.name}?`,
      a: "ab 9,90 €/Monat pro Fahrzeug (2 Autos 18,90 €), monatlich kündbar — inkl. Online-Buchung, Leitstelle und QR-Code. iPhone-App im App Store; Anfrage unter luckystaxiapp.de/onboard.html.",
    },
  ];
  if (faqExtra) faqs.splice(1, 0, faqExtra);
  else
    faqs.splice(1, 0, {
      q:
        loc.type === "country"
          ? `Gibt es schon Partner in ganz ${loc.name}?`
          : `Gibt es Partner-Taxis in ${loc.name}?`,
      a: `Die Plattform wächst mit angeschlossenen Betrieben. Wo ein Partner aktiv ist, läuft die Buchung unter dessen Namen — neue Betriebe können sich jederzeit anmelden.`,
    });

  const related = relatedLinks(loc, all);
  const relatedHtml = related
    .map((r) => `<li><a href="${esc(r.slug)}.html">${esc(r.name)}</a></li>`)
    .join("\n        ");

  const schemaFaqs = faqs
    .map(
      (f) => `{
            "@type": "Question",
            "name": ${escJson(f.q)},
            "acceptedAnswer": {
              "@type": "Answer",
              "text": ${escJson(f.a)}
            }
          }`
    )
    .join(",\n          ");

  const faqHtml = faqs
    .map(
      (f) => `<article>
        <h3>${esc(f.q)}</h3>
        <p>${esc(f.a)}</p>
      </article>`
    )
    .join("\n      ");

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${esc(url)}">
  <meta name="robots" content="index,follow">
  <meta name="theme-color" content="#1c304f">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="de_DE">
  <meta property="og:url" content="${esc(url)}">
  <meta property="og:image" content="${BASE}/icon-taxi-512.png">
  <link rel="icon" type="image/png" href="../icon-taxi-192.png">
  <link rel="stylesheet" href="../styles.css">
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "name": ${escJson(h1)},
        "url": ${escJson(url)},
        "description": ${escJson(desc)},
        "isPartOf": { "@type": "WebSite", "name": "Luckys Taxi App", "url": "${BASE}/" }
      },
      {
        "@type": "Service",
        "name": ${escJson(`Luckys Taxi App — ${loc.name}`)},
        "serviceType": "Taxi-Buchung und Taxi-Leitstelle",
        "provider": {
          "@type": "Organization",
          "name": "Code & Grow",
          "url": "${BASE}/"${orgBlock}
        },
        "areaServed": { "@type": "${areaType}", "name": ${escJson(loc.name)} },
        "url": ${escJson(url)}
      },
      {
        "@type": "FAQPage",
        "mainEntity": [
          ${schemaFaqs}
        ]
      }${breadcrumbNode}${localBusinessNode}
    ]
  }
  </script>
  <script src="../analytics.js" defer></script>
  <script src="../city-partners.js" defer></script>
</head>
<body class="city-page" data-city="${esc(loc.name)}" data-city-slug="${esc(loc.slug)}" data-country="${esc(loc.country)}" data-loc-type="${esc(loc.type)}">
  <header class="city-hero">
    <div class="city-hero-inner">
      <p class="city-brand"><a href="../index.html">Luckys Taxi App</a></p>
      <h1>${esc(h1)}</h1>
      <p class="city-sub">${esc(heroSub(loc))}</p>
      <div class="city-ctas">
        <a class="btn" href="../book.html">Taxi bestellen</a>
        <a class="btn secondary" href="../onboard.html">Für Betriebe</a>
        <a class="btn secondary" href="${APP_STORE_URL}" rel="noopener" target="_blank">iPhone-App</a>
      </div>
      <figure class="city-flyer-promo city-flyer-promo--drei city-flyer-promo--hero">
        <img
          src="startseite-drei-bilder.png?v=20261116"
          width="1400"
          height="900"
          alt="Luckys Taxi App — drei App-Screens: Fahrgast-Start, Anmeldung und Abholort"
          loading="eager"
        >
        <figcaption class="city-flyer-caption">Luckys Taxi App: Fahrgast, Anmeldung und Abholort</figcaption>
      </figure>
    </div>
  </header>

  <main class="wrap city-main">
${saleBanner(loc)}
    <section class="city-faq" id="produkte" aria-labelledby="cg-products-title">
      <h2 id="cg-products-title">Fertige Produkte von Code &amp; Grow</h2>
      <p>Schon fertig und live — von hier aus erreichbar. Code &amp; Grow (Speyer) bietet Software zum Mieten:</p>
      <article>
        <h3>Luckys Taxi App</h3>
        <p><strong>Fertig &amp; live.</strong> Digitale Leitstelle und Online-Buchung für Taxi-Betriebe.
          Fahrgast-App im <a href="${APP_STORE_URL}" rel="noopener" target="_blank">App Store</a>.
          <a href="../onboard.html">Plattform mieten</a> · <a href="../index.html#produkte">Alle Produkte</a></p>
      </article>
      <article>
        <h3>Collection Shop</h3>
        <p><strong>Fertig &amp; live.</strong> Onlineshop und App zum Mieten unter dem eigenen Namen.
          <a href="https://code-und-grow.de/" rel="noopener" target="_blank">Zur Collection Shop Seite</a></p>
      </article>
      <article>
        <h3>Mitarbeiter-App</h3>
        <p><strong>Demnächst.</strong> App für Teams und Betriebe — in Vorbereitung.</p>
      </article>
    </section>

    <div class="city-split">
      <section class="city-block">
        <h2>Für Fahrgäste in ${esc(loc.name)}</h2>
        <p>${esc(guestText(loc))}</p>
        <p>
          <a class="btn" href="../book.html">Jetzt bestellen</a>
          <a class="btn secondary" href="${APP_STORE_URL}" rel="noopener" target="_blank">App Store (iPhone)</a>
        </p>
      </section>
      <section class="city-block">
        <h2>Für Taxi-Betriebe in ${esc(loc.name)}</h2>
        <p>${esc(operatorText(loc))}</p>
        <p><a class="btn secondary" href="../onboard.html">Partner werden ab 9,90 €</a></p>
      </section>
    </div>

    ${special.localHtml || ""}

    <section id="city-partners" class="city-partners" aria-live="polite" hidden></section>

    <section class="city-faq">
      <h2>Fragen zu ${esc(loc.name)}</h2>
      ${faqHtml}
    </section>

    <nav class="city-nav" aria-label="Weitere Orte">
      <h2>Weitere Orte</h2>
      <ul>
        <li><a href="index.html">Alle Orte</a></li>
        ${relatedHtml}
      </ul>
    </nav>
  </main>

  <footer class="site-footer">
    <nav>
      <a href="../index.html">Start</a>
      <a href="index.html">Städte &amp; Länder</a>
      <a href="../book.html">Taxi bestellen</a>
      <a href="../onboard.html">Partner werden</a>
      <a href="../impressum.html">Impressum</a>
      <a href="../datenschutz.html">Datenschutz</a>
    </nav>
    <p>© 2026 Code &amp; Grow · ${esc(loc.name)}</p>
  </footer>
</body>
</html>
`;
}

function renderHub(all) {
  const byCountry = new Map();
  for (const loc of all) {
    const key = loc.countryName;
    if (!byCountry.has(key)) byCountry.set(key, []);
    byCountry.get(key).push(loc);
  }

  const sections = [];
  const deFirst = [...byCountry.entries()].sort((a, b) => {
    if (a[0] === "Deutschland") return -1;
    if (b[0] === "Deutschland") return 1;
    return a[0].localeCompare(b[0], "de");
  });

  for (const [countryName, locs] of deFirst) {
    const items = locs
      .map((l) => {
        const label =
          l.type === "country" ? `<strong>${esc(l.name)}</strong> (Land)` : esc(l.name);
        return `<li><a href="${esc(l.slug)}.html">${label}</a></li>`;
      })
      .join("\n        ");
    sections.push(`<section class="city-block" style="margin-bottom:1.25rem">
      <h2>${esc(countryName)}</h2>
      <ul class="cities-seo-list">
        ${items}
      </ul>
    </section>`);
  }

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Taxi bestellen: Städte &amp; Länder | Luckys Taxi App</title>
  <meta name="description" content="Taxi online bestellen in Deutschland und Nachbarländern. Lokale Seiten für Fahrgäste und Taxi-Betriebe — Luckys Taxi App.">
  <link rel="canonical" href="${BASE}/staedte/">
  <meta name="robots" content="index,follow">
  <meta name="theme-color" content="#ffcc00">
  <meta property="og:title" content="Taxi bestellen: Städte &amp; Länder | Luckys Taxi App">
  <meta property="og:description" content="Deutschland und Europa: lokale Taxi-Seiten für Fahrgäste und Betriebe.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${BASE}/staedte/">
  <meta property="og:image" content="${BASE}/icon-taxi-512.png">
  <link rel="icon" type="image/png" href="../icon-taxi-192.png">
  <link rel="stylesheet" href="../styles.css">
  <script src="../analytics.js" defer></script>
  <script src="../city-partners.js" defer></script>
</head>
<body class="city-page cities-hub" data-partners-mode="directory">
  <header class="city-hero">
    <div class="city-hero-inner">
      <p class="city-brand"><a href="../index.html">Luckys Taxi App</a></p>
      <h1>Städte &amp; Länder</h1>
      <p class="city-sub">Deutschland bundesweit und Nachbarländer — Seiten für Fahrgäste und Taxi-Betriebe.</p>
      <div class="city-ctas">
        <a class="btn" href="../book.html">Taxi bestellen</a>
        <a class="btn secondary" href="../onboard.html">Plattform mieten</a>
        <a class="btn secondary" href="${APP_STORE_URL}" rel="noopener" target="_blank">iPhone-App</a>
      </div>
      <figure class="city-flyer-promo city-flyer-promo--drei city-flyer-promo--hero">
        <img
          src="startseite-drei-bilder.png?v=20261116"
          width="1400"
          height="900"
          alt="Luckys Taxi App — drei App-Screens: Fahrgast-Start, Anmeldung und Abholort"
          loading="eager"
        >
        <figcaption class="city-flyer-caption">Luckys Taxi App: Fahrgast, Anmeldung und Abholort</figcaption>
      </figure>
    </div>
  </header>
  <main class="wrap city-main">
    <p class="lead">Wähle deinen Ort. Jede Seite erklärt die Buchung für Fahrgäste und die Software für Betriebe. Fokus-Region: Metropolregion Rhein-Neckar (Firmensitz Speyer).</p>
    <section id="city-partners" class="city-partners" aria-live="polite" hidden></section>
    ${sections.join("\n    ")}
  </main>
  <footer class="site-footer">
    <nav>
      <a href="../index.html">Start</a>
      <a href="../book.html">Taxi bestellen</a>
      <a href="../onboard.html">Plattform mieten</a>
      <a href="../impressum.html">Impressum</a>
      <a href="../datenschutz.html">Datenschutz</a>
    </nav>
    <p>© 2026 Code &amp; Grow</p>
  </footer>
</body>
</html>
`;
}

function writeSitemap(all) {
  const staticUrls = [
    ["/", "weekly", "1.0"],
    ["/book.html", "weekly", "0.9"],
    ["/onboard.html", "monthly", "0.8"],
    ["/staedte/", "weekly", "0.85"],
    ["/app.html", "weekly", "0.8"],
    ["/impressum.html", "yearly", "0.3"],
    ["/datenschutz.html", "yearly", "0.3"],
    ["/agb.html", "yearly", "0.3"],
    ["/verkauf.html", "weekly", "0.8"],
    ["/verkauf-it.html", "weekly", "0.8"],
    ["/verkauf-fr.html", "weekly", "0.8"],
    ["/verkauf-nl.html", "weekly", "0.8"],
    ["/verkauf-mc.html", "weekly", "0.8"],
  ];

  const urls = [
    ...staticUrls.map(
      ([loc, freq, prio]) => `  <url>
    <loc>${BASE}${loc}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${prio}</priority>
  </url>`
    ),
    ...all.map((loc) => {
      let prio = "0.55";
      if (RN_SLUGS.has(loc.slug)) prio = "0.85";
      else if (loc.type === "country") prio = "0.75";
      else if (loc.country === "DE") prio = "0.7";
      const freq = RN_SLUGS.has(loc.slug) ? "weekly" : "monthly";
      return `  <url>
    <loc>${BASE}/staedte/${loc.slug}.html</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${prio}</priority>
  </url>`;
    }),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}

function main() {
  const all = buildLocations();
  const onlyNew = process.env.ONLY_NEW === "1";
  fs.mkdirSync(OUT_DIR, { recursive: true });

  if (!onlyNew) {
    for (const f of fs.readdirSync(OUT_DIR)) {
      if (f.endsWith(".html")) fs.unlinkSync(path.join(OUT_DIR, f));
    }
  }

  let written = 0;
  for (const loc of all) {
    const out = path.join(OUT_DIR, `${loc.slug}.html`);
    if (onlyNew && fs.existsSync(out)) continue;
    fs.writeFileSync(out, renderPage(loc, all), "utf8");
    written += 1;
  }
  if (!onlyNew) {
    fs.writeFileSync(path.join(OUT_DIR, "index.html"), renderHub(all), "utf8");
    fs.writeFileSync(SITEMAP, writeSitemap(all), "utf8");
  } else {
    // Sitemap: ensure new DE cities are listed
    let sm = fs.readFileSync(SITEMAP, "utf8");
    for (const loc of all) {
      const locUrl = `${BASE}/staedte/${loc.slug}.html`;
      if (sm.includes(locUrl)) continue;
      const entry = `  <url>
    <loc>${locUrl}</loc>
    <changefreq>monthly</changefreq>
    <priority>0.85</priority>
  </url>
`;
      sm = sm.replace("</urlset>", `${entry}</urlset>`);
    }
    fs.writeFileSync(SITEMAP, sm, "utf8");
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "locations.generated.json"),
    JSON.stringify(
      all.map((l) => ({ slug: l.slug, name: l.name, country: l.country, type: l.type })),
      null,
      2
    ),
    "utf8"
  );

  console.log(
    onlyNew
      ? `ONLY_NEW: wrote ${written} new pages; hub untouched; sitemap merged.`
      : `Generated ${all.length} location pages + hub + sitemap.`
  );
}

main();
