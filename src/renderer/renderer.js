const api = window.clipboard

let entries = []
let selectedIndex = -1
let debounceTimer = null

const searchInput = document.getElementById('search')
const pinnedSection = document.getElementById('pinned-section')
const pinnedList = document.getElementById('pinned-list')
const recentList = document.getElementById('recent-list')
const divider = document.getElementById('divider')
const emptyState = document.getElementById('empty-state')

async function loadEntries(search) {
  entries = await api.listEntries({ search: search || undefined, limit: 200 })
  renderEntries()
}

function renderEntries() {
  const pinned = entries.filter((e) => e.pinned)
  const recent = entries.filter((e) => !e.pinned)

  pinnedList.innerHTML = ''
  recentList.innerHTML = ''

  if (pinned.length > 0) {
    pinnedSection.classList.remove('hidden')
    divider.classList.remove('hidden')
    pinned.forEach((e, i) => pinnedList.appendChild(createItem(e, i)))
  } else {
    pinnedSection.classList.add('hidden')
    divider.classList.add('hidden')
  }

  recent.forEach((e, i) => recentList.appendChild(createItem(e, pinned.length + i)))

  if (entries.length === 0) {
    emptyState.classList.remove('hidden')
  } else {
    emptyState.classList.add('hidden')
  }

  if (selectedIndex >= entries.length) selectedIndex = entries.length - 1
  updateSelection()
}

function createItem(entry, index) {
  const li = document.createElement('li')
  li.className = 'entry-item'
  li.dataset.id = entry.id
  li.dataset.index = index

  if (entry.pinned) {
    const dot = document.createElement('span')
    dot.className = 'pin-dot'
    li.appendChild(dot)
  }

  const content = document.createElement('span')
  content.className = 'entry-content'
  content.textContent = entry.content.replace(/\s+/g, ' ').trim()
  li.appendChild(content)

  const actions = document.createElement('div')
  actions.className = 'entry-actions'

  const pinBtn = document.createElement('button')
  pinBtn.className = `action-btn pin-btn${entry.pinned ? ' pinned' : ''}`
  pinBtn.title = entry.pinned ? 'Unpin' : 'Pin'
  pinBtn.textContent = '📌'
  pinBtn.addEventListener('click', async (e) => {
    e.stopPropagation()
    await api.pinEntry({ id: entry.id, pinned: !entry.pinned })
    loadEntries(searchInput.value)
  })

  const delBtn = document.createElement('button')
  delBtn.className = 'action-btn del-btn'
  delBtn.title = 'Delete'
  delBtn.textContent = '✕'
  delBtn.addEventListener('click', async (e) => {
    e.stopPropagation()
    await api.deleteEntry({ id: entry.id })
    loadEntries(searchInput.value)
  })

  actions.appendChild(pinBtn)
  actions.appendChild(delBtn)
  li.appendChild(actions)

  li.addEventListener('click', () => {
    api.pasteSelect({ id: entry.id })
  })

  li.addEventListener('mouseenter', () => {
    selectedIndex = index
    updateSelection()
  })

  return li
}

function updateSelection() {
  document.querySelectorAll('.entry-item').forEach((el) => {
    el.classList.toggle('selected', parseInt(el.dataset.index) === selectedIndex)
  })
}

function getSelectedItem() {
  return document.querySelector(`.entry-item[data-index="${selectedIndex}"]`)
}

searchInput.addEventListener('input', () => {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    selectedIndex = 0
    loadEntries(searchInput.value)
  }, 150)
})

document.addEventListener('keydown', (e) => {
  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      selectedIndex = Math.min(selectedIndex + 1, entries.length - 1)
      updateSelection()
      getSelectedItem()?.scrollIntoView({ block: 'nearest' })
      break
    case 'ArrowUp':
      e.preventDefault()
      selectedIndex = Math.max(selectedIndex - 1, 0)
      updateSelection()
      getSelectedItem()?.scrollIntoView({ block: 'nearest' })
      break
    case 'Enter':
      e.preventDefault()
      if (selectedIndex >= 0 && entries[selectedIndex]) {
        api.pasteSelect({ id: entries[selectedIndex].id })
      }
      break
    case 'Escape':
      e.preventDefault()
      api.hideOverlay()
      break
  }
})

api.onNewEntry(() => {
  loadEntries(searchInput.value)
})

api.onClearHistory(() => {
  loadEntries('')
  searchInput.value = ''
})

loadEntries('')
searchInput.focus()
