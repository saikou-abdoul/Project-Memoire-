import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Le backend (API Gateway) tourne sur http://localhost:3000
export default defineConfig({
  plugins: [react()],
  server: {
    // 4000 et non le 5173 par défaut de Vite : c'est l'adresse de retour
    // déclarée à e-Signet (ESIGNET_REDIRECT_URI) et enregistrée dans sa
    // fiche client. e-Signet y renvoie le citoyen après authentification ;
    // servir ailleurs donne une page blanche au retour, alors que tout le
    // reste de la chaîne a fonctionné.
    port: 4000,
    strictPort: true,   // échouer bruyamment plutôt que glisser sur 4001
    // Par défaut Vite n'écoutait qu'en IPv6 ([::1]). Selon la pile que le
    // navigateur choisit pour « localhost », le retour d'e-Signet tombait
    // alors sur une connexion refusée — une page blanche, sans erreur.
    host: true,
    // false et non true : le serveur tourne maintenant dans un conteneur
    // sans navigateur, où tenter d'en ouvrir un échoue (spawn xdg-open
    // ENOENT) à chaque démarrage.
    open: false,
    // nginx relaie la requête sous le nom "guichetunique" (voir nginx/nginx.conf) :
    // sans l'autoriser ici, Vite refuse la requête comme venant d'un hôte inconnu.
    allowedHosts: ['localhost', 'guichetunique'],
  },
});
