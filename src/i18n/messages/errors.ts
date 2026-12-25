const en = {
  notFound: { title: "This page does not exist", body: "The link may be incomplete or may have expired. If it came by email, open it again from the email.", home: "Back to the home page" },
  failed: { title: "Something went wrong", body: "This page could not be shown. Please try again in a moment.", retry: "Try again" },
};

const fr: typeof en = {
  notFound: { title: "Cette page n'existe pas", body: "Le lien est peut-être incomplet ou expiré. S'il vient d'un email, ouvrez-le à nouveau depuis cet email.", home: "Retour à l'accueil" },
  failed: { title: "Un problème est survenu", body: "Cette page n'a pas pu s'afficher. Réessayez dans un instant.", retry: "Réessayer" },
};

export const errorMessages = { en, fr };
