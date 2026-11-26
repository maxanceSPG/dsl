# TP sur les langages dédiés (DSL)



Ces séances de TP sont à réaliser en binôme.

## Objectifs généraux du TP

Au cours de ces séances, vous allez créer votre propre version de RoboML, un langage permettant de définir le comportement d'un petit robot. Construire le DSL consistera à modéliser le domaine (*c.-à-d.* les concepts et leurs relations) et à implémenter l'outillage associé : *p. ex.* l'éditeur de texte et ses services, un interpréteur (via un simulateur web) et un compilateur (vers du code Arduino qui s'exécutera sur le robot lui-même).

Vous trouverez ci-dessous un exemple de programme que nous souhaitons pouvoir écrire dans votre langage.

```
let void entry () {
    setSpeed(150 in mm) // distance par seconde (ici 150 mm/s)
    var number count = 0
    loop count < 5
    {	
        count = count + 1
        square()
    }
}

let void square(){
    Forward 30 in cm
    Clock 90
    Forward 300 in mm
    Clock 90
    Forward 30 in cm
    Clock 90
    Forward 300 in mm
    Clock 90
}
```

Une fois exécuté, le programme ci-dessus doit régler la vitesse du robot, puis effectuer 5 fois (boucle) un déplacement en forme de carré (fonction `square`).

Le robot utilisé pour ce TP possède quatre roues munies chacune de leur propre moteur, ainsi qu'un capteur à ultrasons permettant de mesurer la distance à un objet situé devant lui. Nous attendons de votre langage qu'il suive principalement le paradigme de programmation impérative, avec de l'arithmétique de base et des commandes pour le robot.

## Évaluation

Ces TP sont divisés en trois parties, correspondant aux trois principaux aspects de l'implémentation d'un DSL : la syntaxe abstraite, la syntaxe concrète et la sémantique.

Les séances de TP de ce cours consisteront à réaliser ces différents aspects. Après chaque étape majeure, vous devrez présenter votre travail à votre enseignant de TP lors d'une courte démonstration, qui servira à vous noter. Vous ne pourrez passer à l'étape suivante qu'une fois la partie en cours validée par l'enseignant.

Afin de vous encourager à terminer complètement au moins l'une des deux sémantiques possibles, tout en explorant à la fois la compilation et l'interprétation, vous devrez choisir une sémantique majeure et une sémantique mineure.
La sémantique majeure servira à évaluer votre projet.
La sémantique mineure n'est pas obligatoire, mais peut vous rapporter des points bonus.
La grille d'évaluation est la suivante :
- Syntaxe abstraite : 5
- Syntaxe concrète : 5
- Sémantique : 10

## Partie 1 - Modélisation du domaine : définition du métamodèle du langage avec Ecore

La première étape de la définition d'un langage consiste à modéliser les concepts et leurs relations dans le domaine ciblé par votre langage.
Cela aboutit à la création du métamodèle du langage, qui définit sa syntaxe abstraite.
Pour cette partie, vous pouvez utiliser l'outil de votre choix : le framework Ecore, un éditeur UML en ligne, ou même simplement un stylo et une feuille de papier !

Si vous choisissez Ecore, vous trouverez ci-dessous quelques instructions pour vous aider sur l'aspect technique.

Voici une courte liste de concepts obligatoires :
- Déplacement (avant, arrière, côtés)
- Rotation
- Vitesse
- Capteurs (temps, distance à l'obstacle situé devant le robot)
- Unités (*p. ex.* cm, mm)
- Expressions arithmétiques et booléennes de base
- Structures de contrôle (boucle, conditions)
- Fonctions et variables

**N.B. :** Pour les unités, vous pouvez les implémenter soit comme une « fonction de conversion » (cast), soit comme un type concret du langage.
> Pour les unités, vous pouvez les implémenter soit comme une « fonction de conversion » (cast), soit comme un type concret du langage.  
Comme conversion -> `var number length = 10 in cm`.  
Comme type -> `var cm length = 10`.

### Modélisation avec Ecore

Dans votre Eclipse RCP incluant EMF, Xtext et Xtend (p. ex. [Eclipse DSL](https://www.eclipse.org/downloads/packages/release/2024-12/r/eclipse-ide-java-and-dsl-developers) avec en plus les [Ecore tools](https://projects.eclipse.org/projects/modeling.emft.ecoretools), que vous pouvez installer via _Help_ -> _Eclipse Marketplace..._ -> rechercher `ecoretools`), créez un _Ecore Modeling Project_. Vous pouvez ensuite commencer à modéliser votre domaine sous la forme d'un métamodèle orienté objet, qui doit représenter les différents concepts de votre langage et la manière dont ils sont liés.

Vous pouvez valider votre métamodèle en faisant un clic droit sur votre modèle ecore, puis en cliquant sur _Validate_.

Une fois cela fait, vous pouvez générer l'implémentation Java de votre modèle de domaine en ouvrant le fichier `genmodel` associé, en faisant un clic droit sur l'élément racine, puis _Generate all_. Ce n'est pas obligatoire pour la suite du TP.

Vous pouvez évaluer l'expressivité de votre métamodèle (*c.-à-d.* vérifier qu'il capture bien votre domaine, ce qui signifie dans votre cas qu'il permet de modéliser l'exemple proposé) en ouvrant le métamodèle Ecore, en faisant un clic droit sur le concept de l'élément racine de votre modèle attendu, et en choisissant _Create dynamic instance_. Vous pouvez alors créer un modèle dans un éditeur arborescent et vous assurer que votre métamodèle permet la structure de modèle attendue.

## Partie 2 - Modélisation textuelle : définition de la grammaire Langium et de l'éditeur de votre langage

Après avoir défini le domaine, il est temps de passer à l'éditeur de texte de votre langage. Dans ce TP, nous allons construire cet éditeur avec l'atelier [Langium](https://langium.org/), basé sur TypeScript, afin de créer une extension Visual Studio Code permettant l'édition de votre langage.

Si ce n'est pas déjà fait, vous devrez installer un [environnement Node](https://nodejs.org/en/download) ainsi que [Visual Studio Code](https://code.visualstudio.com/docs/setup/setup-overview), puis exécuter la commande `npm i -g yo@5.1.0 generator-langium@3.3.0` pour installer le générateur de projets Langium. Exécutez ensuite `yo langium` pour créer le projet. Plusieurs éléments vous seront proposés ; vous **devez** répondre oui à tous, puis choisir un nom de langage, un nom d'extension et une extension de fichier (*p. ex.* .rob).
Vous pouvez aussi installer l'extension Langium depuis le marketplace de VSCode pour bénéficier de la coloration syntaxique et de la validation dans votre grammaire.

> [!IMPORTANT]
> Nous utilisons une version particulière de yo et de generator-langium dans ces TP, en raison de l'évolution rapide des versions de Langium.
> **Assurez-vous d'utiliser ces versions**.

Selon l'outil de modélisation choisi en Partie 1, l'étape suivante peut légèrement varier. Si vous avez choisi une autre méthode qu'Ecore, passez la section suivante.

> [!NOTE]
> La syntaxe concrète du langage est flexible, mais faites en sorte qu'elle soit concise et utilisable par des non-experts en programmation. Demandez à votre enseignant pendant les TP si vous prévoyez de modifier la syntaxe.

### Modélisation avec Ecore

Si vous avez choisi de modéliser votre domaine avec Ecore et Eclipse dans la partie précédente, vous savez peut-être qu'il est possible de générer un projet Xtext à partir d'un projet Ecore (en créant un nouveau _Xtext Project From Existing Ecore Models_). Après la création, vous devez convertir le métamodèle en projet Xtext (clic droit sur le métamodèle -> _Configure_ -> _Convert to Xtext Project_). Heureusement, il est possible de convertir une grammaire Xtext en grammaire Langium grâce à [ce projet](https://github.com/TypeFox/xtext2langium). Vous pouvez donc écrire votre grammaire en Xtext plutôt qu'en Langium si vous le souhaitez.

Pour convertir une grammaire, allez dans le menu Eclipse _Help_ -> _Install new software_ -> dans le champ du site, collez l'URL `https://typefox.github.io/xtext2langium/download/updates/v0.4.0/` et installez le paquet. Ensuite, ouvrez le fichier `META-INF/MANIFEST.MF` de votre projet Xtext, passez à l'onglet _Dependencies_ et ajoutez Xtext2langium comme dépendance. N'oubliez pas d'enregistrer votre fichier manifest. Vous pouvez ensuite ouvrir le fichier MWE2 (nommé quelque chose comme `GenerateMyDsl.mwe2`) de votre projet et remplacer le champ `fragment` par :

```
fragment = io.typefox.xtext2langium.Xtext2LangiumFragment {
        outputPath = './langium'
    }
```

Faites un clic droit sur le fichier MWE2 et exécutez-le. Un dossier `langium` devrait apparaître dans votre projet, avec les fichiers de grammaire `.langium` correspondants, que vous pouvez placer dans le dossier `src/language/` du projet Langium. Assurez-vous que les noms des grammaires correspondent entre vos projets, sinon vous devrez résoudre les conflits manuellement.

### Autres types de modélisation

Puisque vous avez déjà modélisé votre domaine, il faut traduire ce travail de modélisation en un métamodèle compréhensible par Langium. Pour cela, on peut insérer dans la grammaire des interfaces de style TypeScript, dont la spécification complète est disponible [ici](https://langium.org/docs/reference/semantic-model/#declared-types). À titre d'exemple, voici le modèle que l'on pourrait utiliser pour un langage de machine à états finis :

```ts
interface StateMachine {
    name: string
    states: State[]
    transitions: Transition[]
    initialState: State
}

interface State {
    name: string
    output: string
}

interface Transition {
    name: string
    input: string
    start: @State
    target: @State
}
```

Vous pouvez ensuite écrire les règles de grammaire textuelle qui retourneront les types que vous avez spécifiés.

### Extension VSCode avec Langium

Une fois que vous disposez d'une [grammaire Langium](https://langium.org/docs/grammar-language/) valide, vous pouvez lancer les commandes `npm run langium:generate` et `npm run build` pour construire le projet.

Vous pouvez tester votre éditeur au fil de vos modifications, soit en lançant la commande `code --extensionDevelopmentPath=$PWD`, soit en démarrant une session de débogage dans VSCode ; dans les deux cas, une instance de VSCode s'ouvrira avec votre extension chargée. Vous pourrez y créer des exemples et des fichiers de test pour votre langage. Un objectif pour cette partie peut être que votre langage parvienne à analyser les exemples donnés dans ce document, comme celui-ci :

```
let void entry () {
    setSpeed(200 mm) // distance par seconde (ici 200 mm/s)
    var number time = getTimestamp()
    loop time < 60000
    {
        var number dist = getDistance() in cm
        Forward dist - 25 in cm
        Clock 90
        time = getTimestamp()
    }
}
```

> [!NOTE]
> Si vous avez modifié la syntaxe, c'est l'AST équivalent écrit avec votre syntaxe qui vous sert de test.

### Comment vérifier ma grammaire ?

Quand la grammaire grossit, il peut devenir difficile de vérifier qu'elle est valide.
Même en testant votre langage, vous ne pouvez pas garantir que votre AST est construit comme vous le souhaitez.
Pour aider les concepteurs de langages dans cette tâche, Langium propose deux outils.

Le premier est directement accessible depuis l'extension VSCode de Langium : tapez `>railroad` dans l'accès rapide (CTRL + SHIFT + P) et cliquez sur « Langium: Show Railroad Syntax Diagram ».
Cela ouvre un nouveau panneau qui affiche votre grammaire sous forme graphique.
Vous pouvez ainsi vérifier votre grammaire à un niveau plus élevé.

![railroad](./images/railroad.png)

Le second est accessible depuis le site de Langium, sur la [page `Playground`](https://langium.org/playground/).
Vous pouvez y coller votre grammaire (sans oublier de coller aussi vos types et terminaux, et en retirant vos imports) ainsi qu'un programme conforme à la grammaire.
En cliquant sur l'icône « Tree », vous ouvrez un nouveau panneau qui affiche l'arbre syntaxique abstrait de votre programme, en JSON.
Attention toutefois : le playground a parfois des problèmes de rafraîchissement, et l'éditeur du programme peut ne plus être synchronisé avec celui de la grammaire.

![playground](./images/playground.png)

### Validation

Tout ce qui concerne votre langage ne peut pas être spécifié dans la grammaire.
Langium vous permet d'écrire des règles de validation personnalisées dans le fichier `src/language/<votre-langage>-validator.ts`.
Une règle de validation est une fonction rattachée à un concept de votre AST : Langium l'exécute sur chaque nœud correspondant du programme, et elle peut signaler des erreurs ou des avertissements affichés directement dans l'éditeur.
Vous trouverez comment les écrire et les enregistrer dans la [documentation de Langium](https://langium.org/docs/learn/workflow/create_validations/).

Nous attendons de vous que vous écriviez **2 ou 3 règles de validation** pertinentes pour votre langage.
Inutile d'écrire un vérificateur de types complet ici. Des validations simples peuvent être un avertissement lorsqu'un nom de variable ou de fonction ne respecte pas une convention de nommage (camelCase/snake_case), ou une erreur lorsqu'une fonction est appelée avec un mauvais nombre d'arguments.

## Partie 3 - Modélisation exécutable

Dans les étapes précédentes, vous avez d'abord identifié les concepts fondamentaux de votre langage, puis implémenté une syntaxe textuelle permettant de définir des instances de ces concepts.
À ce stade, vos programmes devraient pouvoir être analysés, ce qui signifie que Langium pourra vous fournir un [arbre syntaxique abstrait](https://fr.wikipedia.org/wiki/Arbre_de_la_syntaxe_abstraite) (AST) représentant vos programmes.
L'étape suivante consiste à exécuter ces instances de modèle : soit par interprétation, soit par compilation. Vous devrez les implémenter dans des fichiers `compiler.ts` et `interpreter.ts` (inspirez-vous du fichier `generator.ts` du dossier cli), à placer dans un nouveau dossier `src/semantics/`.

Pour exécuter le programme, vous utiliserez le [patron de conception visiteur](https://fr.wikipedia.org/wiki/Visiteur_(patron_de_conception)) afin d'implémenter un compilateur ciblant le langage Arduino (permettant l'exécution sur un vrai robot) et un interpréteur exécutant directement le programme.
Le patron visiteur permet de séparer la définition du langage en deux parties : la syntaxe (syntaxe abstraite définie par le métamodèle et syntaxe concrète définie par la grammaire) et la sémantique (interpréteur et compilateur), ce qui facilite l'extension et l'évolution de la sémantique du langage.
Chaque méthode implémentée dans un visiteur représente la sémantique d'un concept, et s'appuie souvent sur la sémantique de ses enfants dans l'AST.

Langium ne fournit pas de patron visiteur par défaut.
Pour éviter de créer le patron à la main, vous pouvez utiliser une bibliothèque externe : [langium-visitor](https://www.npmjs.com/package/langium-visitor).
Pour l'utiliser, installez-la dans votre projet avec `npm i -D langium-visitor`.
Vous pouvez ensuite ajouter une nouvelle commande de script dans votre fichier `package.json` pour générer le visiteur : `"langium:visitor": "langium-visitor"`.
La bibliothèque utilise la grammaire JSON compilée par Langium à partir de vos fichiers `.langium` pour générer automatiquement les interfaces du visiteur.
Vous trouverez plus d'informations sur la manière de brancher le visiteur dans votre projet Langium sur le [dépôt GitHub](https://github.com/theogiraudet/langium-visitor).

### Interprétation

Dans ce TP, votre interpréteur s'exécutera sur un simulateur web du robot écrit en JavaScript.
Vous trouverez dans le dossier interpreter de ce dépôt le code du simulateur fourni pour cette partie du TP.
Les fichiers TypeScript du dossier `src/web/simulator` représentent les éléments de la simulation utilisés par votre interpréteur.
Vous y trouverez notamment la classe *Robot*, qui sera manipulée par votre interpréteur.
Vous y trouverez également les classes de scène qui représentent l'environnement dans lequel le robot évolue.  
La scène **EXIGE** que vous ajoutiez des objets timestamp enregistrant les étapes de la simulation afin de la rejouer sur la page web.  
Les fichiers TypeScript du dossier `src/web/lib` servent à afficher la simulation sur la page web et ne doivent être utilisés que côté client.
Ce code TypeScript s'attend à recevoir l'état final de la scène simulée.
Le dossier `static` doit être fusionné avec le dossier `static` de Langium, et les fichiers `index.html` doivent remplacer ceux existants.
Enfin, nous utilisons P5 pour faire le rendu de la simulation dans le navigateur ; vous devez donc l'installer :

```bash
npm i p5@1.11.3
npm i -D @types/p5@1.7.6
```

Pour comprendre comment mettre en place la communication entre le serveur LSP et le client, nous vous proposons de commencer par créer une action LSP « parseAndValidate ».
Le principe général de l'action « parseAndValidate » est décrit [ici](https://web.archive.org/web/20230323045804/https://langium.org/tutorials/customizing_cli/), tandis que le code nécessaire pour définir une nouvelle action LSP utilisable sur le web est détaillé [ici](https://web.archive.org/web/20230323041439/https://langium.org/tutorials/generation_in_the_web/).
Cependant, la documentation de la partie web n'est plus à jour pour la dernière version de Langium.
À la place, vous pouvez ajouter ce code dans le fichier `src/setupClassic.ts` :

```ts
function getDocumentUri(wrapper: MonacoEditorLanguageClientWrapper): string {
    return wrapper.getModel()!.uri.toString();
}

// À la fin de `executeClassic`
const client = wrapper.getLanguageClient();
if (!client) {
    throw new Error('Unable to obtain language client!');
}

setup(client, getDocumentUri(wrapper)); // fonction setup du fichier setup.ts
```

Vous trouverez un exemple de communication entre le client et le serveur, du point de vue du client, dans le fichier `setup.ts` (lignes 101 et 105).

Côté serveur, il faut modifier le fichier `src/language/main-browser.ts` en ajoutant ce code à la fin :

```ts
function getModelFromUri(uri: string): <YourRootConceptFromVisitor> | undefined {
    const document = shared.workspace.LangiumDocuments.getDocument(URI.parse(uri));
    if(document && document.diagnostics === undefined || document?.diagnostics?.filter((i) => i.severity === 1).length === 0) {
        return document.parseResult.value as <YourRootConceptFromVisitor>;
    }
    return undefined;
}

connection.onNotification("custom/hello", (uri: string) => connection.sendNotification("custom/hello", "World"));
```

Ici, on écoute une notification sur la méthode `custom/hello`. À sa réception, on envoie « World » au client sur la même méthode.
Le client affichera alors `Hello World!` dans la console.
Dans votre propre code, vous pouvez remplacer `"World"` par un appel à votre visiteur.
La méthode `getModelFromUri` permet, à partir de l'URI d'un document, d'obtenir votre concept racine, ou `undefined` si le programme n'est pas valide.
Même si elle n'est pas utilisée dans cet exemple, vous pouvez vous en servir dans votre propre code.

Enfin, vous pouvez exécuter `npm run serve` pour lancer votre architecture client/serveur, puis ouvrir l'URL affichée pour tester votre application.

### Compilation

Puisque l'objectif de ce TP est de pouvoir programmer un petit robot à quatre roues avec votre langage, vous devez pouvoir compiler votre code vers quelque chose que le robot comprend : en l'occurrence, le robot utilise une carte Arduino, qui se programme dans un [sous-ensemble du C](https://www.arduino.cc/reference/en/). Vous devrez écrire un compilateur qui génère du code Arduino à partir du modèle défini.

Pour tester votre compilateur, vous aurez besoin de l'[IDE Arduino](https://www.arduino.cc/en/software). Dans un premier temps, vous n'aurez pas besoin du robot : vérifiez simplement que le code généré est valide (action Verify dans l'IDE Arduino).
Lorsque votre générateur produit des programmes Arduino valides, demandez le robot à votre enseignant pour vérifier que le comportement est correct (ou non).

Sur le même principe qu'un interpréteur, un compilateur peut lui aussi être implémenté avec un patron visiteur ; mais au lieu de simuler directement le comportement, vous générerez le code Arduino qui représente ce comportement.


Comme précédemment, vous pouvez placer votre visiteur dans le dossier semantics. Vous pouvez ensuite utiliser votre compilateur en ajoutant une nouvelle commande à l'interface en ligne de commande fournie par Langium ; ce sera le point d'entrée à partir duquel vous appellerez le reste de vos fonctions. L'enregistrement de nouvelles commandes se fait dans `src/cli/main.ts` ; une fois cela fait, vous devriez pouvoir appeler `./bin/cli.js compile <source>` (ou `node ./bin/cli.js compile <source>`) dans votre terminal et obtenir le code Arduino correspondant au programme source passé en argument.

Pour comprendre comment appeler la sémantique depuis la ligne de commande, nous vous proposons de commencer par créer une action « parseAndValidate ».
La description de l'action « parseAndValidate » est disponible [ici](https://langium.org/docs/learn/minilogo/customizing_cli/) ([archive](https://web.archive.org/web/20240916195444/https://langium.org/docs/learn/minilogo/customizing_cli/)).
Vous pourrez ensuite appeler votre visiteur dans une action « generate ».

Vous trouverez dans le dossier `Compiler` un exemple de code permettant de contrôler le robot.
La structure globale de ce programme ne nécessitera pas beaucoup de modifications.
Pour plus de détails sur les actions possibles, consultez la définition de la fonction `demoAction` utilisée dans l'exemple : elle utilise la plupart des mouvements possibles.
> Vous la trouverez dans la bibliothèque MotorWheel, dans le fichier `Omni4WD.cpp`

> [!WARNING]
> Ce robot nécessite des bibliothèques non standard, que vous devrez ajouter.
> Copiez les dossiers du dossier `compiler/Arduino Example/lib/` dans le dossier `libraries` de votre IDE Arduino.

## Problèmes connus

### Aucune configuration d'exécution lors de la génération de la grammaire Langium à partir de la grammaire Xtext

**Avez-vous installé le plugin Eclipse ?**  
**Avez-vous ajouté le plugin à votre projet Xtext ?**  
**Avez-vous modifié le fichier `.mwe2` ?**  

Si vous avez répondu oui à toutes ces questions, vous devez désinstaller puis réinstaller le MWE2 SDK.
Pour cela :
- Allez dans Help → About Eclipse IDE
- Cliquez sur « Installation Details »
- Recherchez « MWE2 Language SDK » et désinstallez-le
- Validez les différentes étapes jusqu'au redémarrage d'Eclipse
- Allez dans Help → Install New Software…
- Dans « Work with », choisissez `2024-12 - https://download.eclipse.org/releases/2024-12`
- Recherchez MWE SDK et installez-le
- Validez les différentes étapes jusqu'au redémarrage d'Eclipse

Cela devrait alors fonctionner.

### Certaines règles de grammaire ne sont pas générées dans ma grammaire Xtext

Lors de la création du projet Xtext, au moment de choisir votre métamodèle, veillez à bien sélectionner votre concept racine dans la liste déroulante.

### Les commentaires de la grammaire Langium générée ne fonctionnent pas

Le plugin Xtext vers Langium semble mal générer les règles de commentaires.
Pour corriger cela, supprimez celles générées par le plugin dans votre fichier de terminaux Langium (`SL_COMMENT` et `ML_COMMENT`) et remplacez-les par les suivantes :

```
hidden terminal ML_COMMENT: /\/\*[\s\S]*?\*\//;
hidden terminal SL_COMMENT: /\/\/[^\n\r]*/;
```

### Dans Langium, mes références croisées ne fonctionnent pas alors que la grammaire semble correcte

Cela peut être lié à la façon dont Langium résout les références croisées (l'étape de liaison, ou *linking*).
Par défaut, un élément nommé (instance d'un concept possédant un attribut `name`) est visible par tous les éléments qui sont des enfants (transitifs) de son conteneur.
S'il existe un élément intermédiaire entre A et les éléments auxquels A doit être accessible, fusionnez le concept de A avec celui de son conteneur.

![scope](./images/scope.png)

### Le visiteur `langium-visitor` est introuvable

Cette erreur ne se produit que sur les ordinateurs Windows.
Pour résoudre le problème, installez `langium-visitor` globalement :

```bash
npm i -g langium-visitor
```
