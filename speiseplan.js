/* SPEISEPLAN: am einfachsten über pflege.html ändern.
   Von Hand: Text zwischen den Anführungszeichen ersetzen.
   "bild" darf leer sein, eine Bilddatei im selben Ordner (teller.jpg) oder ein Link.
   "empfehlung": "" oder "tag" oder "saison".   "beispiel": true zeigt den Hinweis "Beispiel".
   "geschlossen": Urlaubs- und Feiertage, zum Beispiel ["2026-12-24","2026-12-28"]. */
window.SPEISEPLAN = {
  "hinweis": "",
  "geschlossen": [],
  "gerichte": [
    {
      "tag": "Montag",
      "gericht": "Beispielgericht Montag",
      "beschreibung": "Hier steht in ein, zwei Sätzen, was heute auf den Teller kommt.",
      "preis": "0,00 €",
      "bild": "https://images.unsplash.com/photo-1476718406336-bb5a9690ee2a?auto=format&q=72&w=560&h=560&fit=crop&crop=focalpoint&fp-x=0.557&fp-y=0.538&fp-z=1.53",
      "vegetarisch": true,
      "empfehlung": "saison",
      "beispiel": true
    },
    {
      "tag": "Dienstag",
      "gericht": "Beispielgericht Dienstag",
      "beschreibung": "Hier steht in ein, zwei Sätzen, was heute auf den Teller kommt.",
      "preis": "0,00 €",
      "bild": "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&q=72&w=560&h=560&fit=crop&crop=focalpoint&fp-x=0.544&fp-y=0.53&fp-z=1.86",
      "vegetarisch": false,
      "empfehlung": "",
      "beispiel": true
    },
    {
      "tag": "Mittwoch",
      "gericht": "Beispielgericht Mittwoch",
      "beschreibung": "Hier steht in ein, zwei Sätzen, was heute auf den Teller kommt.",
      "preis": "0,00 €",
      "bild": "https://images.unsplash.com/photo-1481931098730-318b6f776db0?auto=format&q=72&w=560&h=560&fit=crop&crop=focalpoint&fp-x=0.367&fp-y=0.328&fp-z=1.92",
      "vegetarisch": false,
      "empfehlung": "tag",
      "beispiel": true
    },
    {
      "tag": "Donnerstag",
      "gericht": "Beispielgericht Donnerstag",
      "beschreibung": "Hier steht in ein, zwei Sätzen, was heute auf den Teller kommt.",
      "preis": "0,00 €",
      "bild": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&q=72&rect=1190,60,3220,3220&w=560&h=560&fit=crop",
      "vegetarisch": true,
      "empfehlung": "",
      "beispiel": true
    }
  ]
};
