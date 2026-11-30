---
title: Shopify Polaris dans Vue 3 avec des templates Pug
description: Écrivez les composants polaris-vue-elements dans des composants monofichiers Vue avec <template lang="pug"> — props, v-model, événements et slots nommés en Pug, et lint des templates avec ESLint.
---

# Utiliser des templates Pug {#using-pug-templates}

Les wrappers sont de simples composants Vue : ils fonctionnent dans `<template lang="pug">` comme
dans des templates HTML. Props, `v-model`, événements et slots nommés s'écrivent de la même façon.

## Installation {#setup}

Le compilateur de composants monofichiers de Vue compile les templates Pug dès que le package
`pug` est installé :

```sh
npm install -D pug
```

Rien d'autre ne change : gardez le script du runtime Polaris dans `index.html` et l'option
`isCustomElement` pour les balises `s-*` décrits dans [Premiers pas](./getting-started).

## Exemple {#example}

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { SBanner, SButton, SModal, SPage, SSection, SStack, SText, STextArea, STextField } from 'polaris-vue-elements'

const name = ref('')
const notes = ref('')
const modal = useTemplateRef<InstanceType<typeof SModal>>('modal')
</script>

<template lang="pug">
SPage(heading="Settings")
  SSection(heading="Profile")
    SStack(gap="base")
      SBanner(tone="info")
        SText Changes save when you click Save.
      STextField(v-model="name" label="Name")
      STextArea(v-model="notes" label="Notes" :rows="3")
      SButton(command-for="demo-modal" command="--show") Open
      SButton(@click="modal?.$el.showOverlay()") Open from code
  SModal#demo-modal(ref="modal" heading="Demo modal")
    SText Modal content.
    template(#primary-action)
      SButton(variant="primary" command-for="demo-modal" command="--hide") Close
</template>
```

## De HTML à Pug {#from-html-to-pug}

| Dans un template HTML | En Pug |
| --- | --- |
| `<SButton variant="primary">Save</SButton>` | `SButton(variant="primary") Save` |
| `<SModal id="demo-modal">` | `SModal#demo-modal` |
| `<STextArea :rows="3" />` | `STextArea(:rows="3")` |
| `<STextField v-model="name" />` | `STextField(v-model="name")` |
| `<SButton @click="save">` | `SButton(@click="save")` |
| `<template #primary-action>` | `template(#primary-action)` |

Les [particularités connues](./quirks) s'appliquent sans changement : les props de type nombre
doivent toujours être liées (`:rows="3"`), et le slot `primary-action` de `SModal` n'accepte
toujours qu'un seul bouton avec `variant="primary"`.

## Lint des templates Pug {#linting-pug-templates}

ESLint avec eslint-plugin-vue ne lint pas `<template lang="pug">` à lui seul.
[`eslint-plugin-pug-vue`](https://pug-lint.dev/fr/?ref=polaris-vue-elements) applique vos règles
`vue/*` aux templates Pug et ajoute des règles qui corrigent l'indentation, les blocs d'attributs
et les guillemets avec `eslint --fix` :

```sh
npm install -D eslint eslint-plugin-vue vue-eslint-parser eslint-plugin-pug-vue
```

```js
// eslint.config.js
import pluginVue from 'eslint-plugin-vue'
import vuePug from 'eslint-plugin-pug-vue'

export default [
  ...pluginVue.configs['flat/recommended'],
  ...vuePug.configs.recommended,
]
```

Avec `flat/recommended`, la règle `vue/attribute-hyphenation` signale les noms d'attributs en
camelCase comme `commandFor`, en Pug comme en HTML. Écrivez `command-for` (les wrappers acceptent
les deux formes) ou désactivez la règle. Consultez la
[documentation d'eslint-plugin-pug-vue](https://pug-lint.dev/fr/guide/getting-started?ref=polaris-vue-elements)
pour ses règles, la configuration de l'éditeur et l'utilisation avec oxlint.
