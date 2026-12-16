"""Compatibilité : l'authentification JWT de Property est désormais RS256.

L'implémentation vit dans ``shared.authentication`` et vérifie uniquement la
signature RS256 avec la clé publique d'Identity. Aucun repli HS256 ni duplicata
de ``TokenUser`` ne subsiste ici.
"""

from shared.authentication import JWTAuthentication

__all__ = ["JWTAuthentication"]
