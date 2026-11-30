---
title: 在 Vue 3 中通过 Pug 模板使用 Shopify Polaris
description: 在 Vue 单文件组件中用 <template lang="pug"> 编写 polaris-vue-elements 组件——在 Pug 中使用 prop、v-model、事件和具名 slot，并用 ESLint 检查这些模板。
---

# 使用 Pug 模板 {#using-pug-templates}

这些封装组件就是普通的 Vue 组件，因此在 `<template lang="pug">` 中的用法与在 HTML 模板中
完全相同：prop、`v-model`、事件和具名 slot 都可以照常使用。

## 设置 {#setup}

安装 `pug` 包之后，Vue 的单文件组件编译器就能编译 Pug 模板：

```sh
npm install -D pug
```

其他都无需改动：照常保留 `index.html` 中的 Polaris 运行时脚本，以及
[快速开始](./getting-started)中针对 `s-*` 标签的 `isCustomElement` 选项。

## 示例 {#example}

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

## 从 HTML 到 Pug {#from-html-to-pug}

| HTML 模板中 | Pug 中 |
| --- | --- |
| `<SButton variant="primary">Save</SButton>` | `SButton(variant="primary") Save` |
| `<SModal id="demo-modal">` | `SModal#demo-modal` |
| `<STextArea :rows="3" />` | `STextArea(:rows="3")` |
| `<STextField v-model="name" />` | `STextField(v-model="name")` |
| `<SButton @click="save">` | `SButton(@click="save")` |
| `<template #primary-action>` | `template(#primary-action)` |

[已知问题](./quirks)同样适用：数字类型的 prop 仍然需要绑定
（`:rows="3"`），`SModal` 的 `primary-action` slot 仍然只接受一个
`variant="primary"` 的按钮。

## 检查 Pug 模板 {#linting-pug-templates}

ESLint 加上 eslint-plugin-vue 本身不会检查 `<template lang="pug">`。
[`eslint-plugin-pug-vue`](https://pug-lint.dev/zh/?ref=polaris-vue-elements) 会在 Pug 模板上运行你的 `vue/*` rule，
并新增一些 rule，通过 `eslint --fix` 修复缩进、属性块和引号：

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

使用 `flat/recommended` 时，`vue/attribute-hyphenation` rule 会报告 `commandFor`
这样的 camelCase 属性名，Pug 与 HTML 中都一样。请写成 `command-for`（封装组件两种写法都接受），或者
关闭该 rule。其 rule、编辑器设置以及与 oxlint 搭配使用，请参阅
[eslint-plugin-pug-vue 文档](https://pug-lint.dev/zh/guide/getting-started?ref=polaris-vue-elements)。
