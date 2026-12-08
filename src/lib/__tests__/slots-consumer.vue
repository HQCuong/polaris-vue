<script setup lang="ts">
// Type-only fixture: checked by `vue-tsc --build` (tsconfig.vitest.json), never run.
// It pins the slot types of the wrappers: the manifest's named slots are accepted, a
// misspelled one is an error, and default content is accepted everywhere.
import { SButton, SEmptyState, SModal, SPage, STextField } from '../index'

defineProps<{ slotName: string }>()
</script>

<template>
  <SModal id="m" heading="Heading">
    Body
    <template #primary-action>
      <SButton variant="primary">Save</SButton>
    </template>
    <template #secondary-actions>
      <SButton>Cancel</SButton>
    </template>
  </SModal>
  <SPage heading="Page">
    <template #aside>Aside</template>
    <template #breadcrumb-actions>Back</template>
    <!-- App Bridge's title-bar slot, which the Polaris manifest leaves out -->
    <template #accessory>Draft</template>
  </SPage>

  <!-- A dynamic name is not checked, and forwarding every slot still type-checks -->
  <SModal id="dynamic" heading="Dynamic">
    <template #[slotName]>Dynamic</template>
  </SModal>
  <SModal id="forward" heading="Forward">
    <template v-for="(_, name) in $slots" #[name]>
      <slot :name="name" />
    </template>
  </SModal>
  <STextField label="Price">
    <template #accessory>USD</template>
  </STextField>

  <!-- Default content on elements whose manifest lists no default slot -->
  <SEmptyState heading="Nothing yet">Add a product to get started.</SEmptyState>

  <SModal id="typo" heading="Typo">
    <!-- @vue-expect-error `primry-action` is not a slot of SModal -->
    <template #primry-action>
      <SButton variant="primary">Save</SButton>
    </template>
  </SModal>
  <SButton>
    <!-- @vue-expect-error SButton has no named slots -->
    <template #icon>x</template>
  </SButton>
</template>
