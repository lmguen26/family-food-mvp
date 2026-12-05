# Cuisine familiale — V0.1
Application statique FR-CA, mobile, sans serveur ni SQLite. Données privées dans IndexedDB; aucune synchronisation. Prix indicatifs provenant de https://epiceries.ca/developers (cache de 5 minutes). Le filtre magasin de l'API correspond au magasin le moins cher, non à son assortiment complet. Vérifier les prix chez le marchand.
## Démarrage
Servir la racine avec `python -m http.server 8000` puis ouvrir http://localhost:8000. GitHub Pages: main / root. Sur iPhone: Safari > Partager > Sur l'écran d'accueil.
## Tests
Node 22: `npm test`. E2E: `npm install`, `npx playwright install chromium`, `npm run test:e2e`. Le test API utilise une réponse simulée; vérifier séparément en production.
## Limites
Recettes de démonstration originales au format Cooklang (sous-ensemble affiché en texte); pas de parsing ni d'ajustement automatique. Les menus, listes, stocks et favoris sont locaux et exportables. Aucun panier marchand automatisé, aucune synchronisation Cookidoo, aucune commande d'appareil. Les quantités sont indicatives et saisies manuellement. Sauvegarder régulièrement en JSON.
