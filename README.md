# N.A. Structures : démo statique

Pages HTML des maquettes, servies par Nginx dans Docker.

## Déploiement

Un push sur `main` lance `.github/workflows/deploy.yml` : vérification des liens, test de l'image,
puis envoi sur le VPS (`/opt/na-structures/app`) et redémarrage du seul conteneur `na-structures-web`.

- Secrets GitHub requis : `VPS_HOST`, `VPS_USER` et `VPS_SSH_KEY` (clé privée dont la clé publique est autorisée sur le VPS).
- Port : `8098`.
- La clé d'hôte du VPS est épinglée dans `deploy/host_key.pub` ; la mettre à jour si le serveur est réinstallé.

## En local

```
docker compose up -d --build
```

puis ouvrir http://127.0.0.1:8098
