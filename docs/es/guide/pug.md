---
title: Shopify Polaris en Vue 3 con plantillas Pug
description: Escribe componentes de polaris-vue-elements en componentes de un solo archivo de Vue con <template lang="pug"> — props, v-model, eventos y slots con nombre en Pug, y cómo analizar las plantillas con ESLint.
---

# Usar plantillas Pug {#using-pug-templates}

Los wrappers son componentes de Vue normales, así que funcionan en `<template lang="pug">` igual
que en las plantillas HTML: las props, `v-model`, los eventos y los slots con nombre se trasladan
tal cual.

## Configuración {#setup}

El compilador de componentes de un solo archivo de Vue compila las plantillas Pug en cuanto el
paquete `pug` está instalado:

```sh
npm install -D pug
```

No cambia nada más: mantén el script del runtime de Polaris en `index.html` y la opción
`isCustomElement` para las etiquetas `s-*` de [Primeros pasos](./getting-started).

## Ejemplo {#example}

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

## De HTML a Pug {#from-html-to-pug}

| En una plantilla HTML | En Pug |
| --- | --- |
| `<SButton variant="primary">Save</SButton>` | `SButton(variant="primary") Save` |
| `<SModal id="demo-modal">` | `SModal#demo-modal` |
| `<STextArea :rows="3" />` | `STextArea(:rows="3")` |
| `<STextField v-model="name" />` | `STextField(v-model="name")` |
| `<SButton @click="save">` | `SButton(@click="save")` |
| `<template #primary-action>` | `template(#primary-action)` |

Las [peculiaridades conocidas](./quirks) se aplican sin cambios: las props de tipo número siguen
necesitando enlazarse (`:rows="3"`), y el slot `primary-action` de `SModal` sigue aceptando un
solo botón con `variant="primary"`.

## Analizar plantillas Pug con el linter {#linting-pug-templates}

ESLint con eslint-plugin-vue no analiza `<template lang="pug">` por sí solo.
[`eslint-plugin-pug-vue`](https://pug-lint.dev/es/?ref=polaris-vue-elements) ejecuta tus reglas
`vue/*` en las plantillas Pug y añade reglas que corrigen la indentación, los bloques de
atributos y las comillas con `eslint --fix`:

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

Con `flat/recommended`, la regla `vue/attribute-hyphenation` informa de los nombres de atributo en
camelCase como `commandFor`, tanto en Pug como en HTML. Escribe `command-for` (los wrappers
aceptan ambas formas) o desactiva la regla. Consulta la
[documentación de eslint-plugin-pug-vue](https://pug-lint.dev/es/guide/getting-started?ref=polaris-vue-elements)
para ver sus reglas, la configuración del editor y su uso con oxlint.
