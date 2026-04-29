<script setup>
import { computed } from 'vue';
import { MDBContainer } from 'mdb-vue-ui-kit';
import { getPeopleFieldExamples } from '../services/spService';

const examples = computed(() => getPeopleFieldExamples());
</script>

<template>
  <MDBContainer class="py-8 md:py-12">
    <div class="mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100 md:p-10">
      <h2 class="mb-4 text-2xl font-semibold text-[#616161]">About</h2>
      <p class="mb-3 text-[#616161]/90 leading-relaxed">
        This expense reimbursement workspace connects to SharePoint lists
        <strong>ExpenseReimbursement</strong> (header) and
        <strong>ExpenseReimbursementList</strong> (detail) through your configured proxy.
        Requests are saved by creating the header first, then detail rows linked to the new ID.
      </p>
      <p class="text-[#616161]/90 leading-relaxed">
        Configure <code class="rounded bg-gray-100 px-1 py-0.5 text-sm">VITE_SITE_URL</code>,
        list identifiers, and
        <code class="rounded bg-gray-100 px-1 py-0.5 text-sm">VITE_PROXY_BASE_URL</code>
        in your environment file so API calls route correctly.
      </p>
      <div class="mt-6 space-y-4 text-sm text-[#616161]">
        <div>
          <h3 class="mb-2 text-base font-semibold">People and Group implementation</h3>
          <p class="leading-relaxed">
            Header items are queried with optimized <code>$select</code> and <code>$expand</code>
            so <code>Approver</code> resolve as full people objects.
            User lookup searches SharePoint site users by name or email, and saves the selected person
            with <code>ApproverId</code>.
          </p>
        </div>
        <div>
          <div class="mb-1 font-medium">Current-user filter expression</div>
          <code class="rounded bg-gray-100 px-2 py-1">AuthorId eq &lt;currentUserId&gt;</code>
        </div>
        <div>
          <div class="mb-1 font-medium">GET: lookup user by email</div>
          <code class="block overflow-x-auto rounded bg-gray-100 px-3 py-2">{{ examples.getLookupUserByEmail }}</code>
        </div>
        <div>
          <div class="mb-1 font-medium">GET: list items with expanded people fields</div>
          <code class="block overflow-x-auto rounded bg-gray-100 px-3 py-2">{{ examples.getListItemsWithPeople }}</code>
        </div>
        <div>
          <div class="mb-1 font-medium">POST body example: save Approver as user ID</div>
          <pre class="overflow-x-auto rounded bg-gray-100 px-3 py-2 text-sm"><code>{
  "__metadata": { "type": "SP.Data.ExpenseReimbursementListItem" },
  "EmployeeId": "EMP001",
  "givenName": "Kanok",
  "surname": "Poolkasem",
  "mail": "kanok.poolkasem@tenant.com",
  "daterequest": "2026-04-16T00:00:00.000Z",
  "requirementDetails": "Taxi claim",
  "ApproverId": 27
}</code></pre>
        </div>
        <div>
          <div class="mb-1 font-medium">POST endpoint</div>
          <code class="block overflow-x-auto rounded bg-gray-100 px-3 py-2">{{ examples.postSaveApprover }}</code>
        </div>
      </div>
    </div>
  </MDBContainer>
</template>
