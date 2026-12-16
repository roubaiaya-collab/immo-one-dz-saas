# Authentification JWT RS256 (Identity → Property / Matching)

Architecture unique : **Identity signe en RS256 avec une clé privée RSA** ;
**Property et Matching vérifient avec la clé publique correspondante**.
Aucun repli HS256 n'existe.

## Variables d'environnement

| Service | Variables | Rôle |
|---|---|---|
| Identity | `JWT_PRIVATE_KEY_PATH` **ou** `JWT_PRIVATE_KEY` | Clé privée de signature |
| Identity | `JWT_PUBLIC_KEY_PATH` **ou** `JWT_PUBLIC_KEY` | Clé publique de vérification interne |
| Property | `JWT_PUBLIC_KEY_PATH` **ou** `JWT_PUBLIC_KEY` | Vérification uniquement |
| Matching | `JWT_PUBLIC_KEY_PATH` **ou** `JWT_PUBLIC_KEY` | Vérification uniquement |

- Les variables `*_PATH` acceptent un chemin absolu ou relatif à `BASE_DIR` du service.
- Les variables sans `_PATH` acceptent le contenu PEM (les `\n` littéraux sont convertis).
- `JWT_SIGNING_KEY` (HS256) n'est plus lu par aucun service.
- Une clé privée ne doit **jamais** être placée dans Property ou Matching.

## Générer une paire de clés de développement (hors dépôt)

OpenSSL :

```bash
mkdir -p ~/.immo-one-dz/jwt
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 \
  -out ~/.immo-one-dz/jwt/jwt-private.pem
openssl rsa -pubout -in ~/.immo-one-dz/jwt/jwt-private.pem \
  -out ~/.immo-one-dz/jwt/jwt-public.pem
```

Ou avec le Python d'un service (PowerShell) :

```powershell
$dir = "$env:USERPROFILE\.immo-one-dz\jwt"
New-Item -ItemType Directory -Force $dir | Out-Null
.\services\matching-service\venv\Scripts\python.exe -c "from cryptography.hazmat.primitives.asymmetric import rsa; from cryptography.hazmat.primitives import serialization as s; k=rsa.generate_private_key(public_exponent=65537,key_size=2048); open(r'$dir\jwt-private.pem','wb').write(k.private_bytes(s.Encoding.PEM,s.PrivateFormat.PKCS8,s.NoEncryption())); open(r'$dir\jwt-public.pem','wb').write(k.public_key().public_bytes(s.Encoding.PEM,s.PublicFormat.SubjectPublicKeyInfo))"
```

Les clés restent hors du dépôt (`~/.immo-one-dz/jwt`) et ne doivent jamais être commitées.

## Configurer les trois services localement

```powershell
$dir = "$env:USERPROFILE\.immo-one-dz\jwt"

# Identity : signe et vérifie
$env:JWT_PRIVATE_KEY_PATH = "$dir\jwt-private.pem"
$env:JWT_PUBLIC_KEY_PATH  = "$dir\jwt-public.pem"

# Property et Matching : vérifient seulement (même shell / même .env local)
$env:JWT_PUBLIC_KEY_PATH  = "$dir\jwt-public.pem"
```

Pour Matching (django-environ), les mêmes valeurs peuvent être ajoutées à
`services/matching-service/.env` local (fichier ignoré par Git). Pour Identity
et Property, les variables sont lues depuis l'environnement du processus.

## Comportement en cas de clé absente

- Identity : aucune clé de repli. La signature RS256 échoue explicitement au
  moment de l'émission du jeton ; la connexion ne peut pas produire de jeton.
- Property / Matching : `ImproperlyConfigured` si aucune clé publique n'est
  configurée lors de la vérification d'un jeton.
