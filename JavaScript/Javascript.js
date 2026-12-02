// 1. Guarda os elementos principais e configura as dimensões da planta da loja.
const MAP_COLUMNS = 12;
const MAP_ROWS = 8;
const STORE_STORAGE_KEY = "guiacart-retail-stores-v2";
const loginForm = document.querySelector("#login-form");
const ownerCheck = document.querySelector("#owner-check");
const ownerFields = document.querySelector("#owner-fields");
const storeNameInput = document.querySelector("#store-name");
const storeAddressInput = document.querySelector("#store-address");
const roleHint = document.querySelector("#role-hint");
const loginScreen = document.querySelector("#login-screen");
const storesScreen = document.querySelector("#stores-screen");
const storeScreen = document.querySelector("#store-screen");
const storeList = document.querySelector("#store-list");
const accountArea = document.querySelector("#account-area");
const accountLabel = document.querySelector("#account-label");
const modeToggle = document.querySelector("#mode-toggle");
const builderToolbar = document.querySelector("#builder-toolbar");
const placementStatus = document.querySelector("#placement-status");
const mapElement = document.querySelector("#supermarket-map");
const mapHelp = document.querySelector("#map-help");
const detailsPanel = document.querySelector("#details-panel");
const productCatalog = document.querySelector("#product-catalog");
const catalogHelp = document.querySelector("#catalog-help");
const highlightProductButton = document.querySelector("#highlight-product");

// 2. Provides a generic sample store so customers can explore the first visit.
function createDemoStores() {
    return [{
        id: "demo-retail-store",
        name: "Varejo de Demonstração",
        address: "Rua Exemplo, 100 - Centro",
        ownerEmail: null,
        demo: true,
        items: [
            {
                id: "demo-shelf-home",
                type: "shelf",
                name: "Utilidades",
                row: 1,
                column: 1,
                products: [
                    { id: "demo-product-notebook", name: "Caderno", price: 18.9, stock: 24 },
                    { id: "demo-product-mug", name: "Caneca", price: 22.5, stock: 8 }
                ]
            },
            {
                id: "demo-shelf-electronics",
                type: "shelf",
                name: "Acessórios",
                row: 1,
                column: 5,
                products: [
                    { id: "demo-product-cable", name: "Cabo USB", price: 29.9, stock: 0 }
                ]
            },
            {
                id: "demo-freezer",
                type: "freezer",
                name: "Freezer de demonstração",
                row: 4,
                column: 2,
                products: [
                    { id: "demo-product-ice-cream", name: "Sorvete", price: 16.75, stock: 12 }
                ]
            },
            {
                id: "demo-checkout",
                type: "checkout",
                name: "Caixa 1",
                row: 6,
                column: 10,
                products: []
            }
        ]
    }];
}

// 3. Recupera as lojas locais; dados inválidos geram um erro visível no console.
function loadStores() {
    const savedStores = localStorage.getItem(STORE_STORAGE_KEY);

    if (!savedStores) {
        return createDemoStores();
    }

    try {
        const parsedStores = JSON.parse(savedStores);

        if (!Array.isArray(parsedStores)) {
            throw new Error("Os dados salvos das lojas não estão em formato de lista.");
        }

        return parsedStores.map((store) => ({
            ...store,
            items: Array.isArray(store.items) ? store.items : []
        }));
    } catch (error) {
        console.error("Não foi possível carregar as lojas salvas:", error);
        return createDemoStores();
    }
}

// 4. Guarda somente a sessão temporária e o estado atual da navegação.
const state = {
    stores: loadStores(),
    session: null,
    currentStoreId: null,
    mode: "explore",
    selectedItemId: null,
    pendingType: null,
    movingItemId: null,
    selectedProductId: null,
    highlightedItemId: null,
    highlightedProductId: null
};

if (!localStorage.getItem(STORE_STORAGE_KEY)) {
    localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(state.stores));
}

// 5. Persiste lojas e mapas sem guardar a senha digitada na entrada.
function saveStores() {
    localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(state.stores));
}

// 6. Cria conteúdo de interface como texto, sem interpretar dados de loja como HTML.
function createElement(tagName, className, text) {
    const element = document.createElement(tagName);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

// 7. Traduz os tipos internos em nomes e símbolos usados no mapa.
function getTypeDetails(type) {
    const typeLabels = {
        shelf: { name: "Estante", icon: "▤" },
        freezer: { name: "Freezer", icon: "❄" },
        checkout: { name: "Caixa", icon: "▣" }
    };

    return typeLabels[type];
}

// 8. Localiza a loja aberta e verifica se o perfil atual pode editá-la.
function getCurrentStore() {
    return state.stores.find((store) => store.id === state.currentStoreId);
}

function canBuild(store) {
    return Boolean(
        store
        && state.session
        && state.session.role === "owner"
        && store.ownerEmail === state.session.email
    );
}

// 9. Alterna entre entrada, diretório e loja sem carregar outra página.
function showScreen(screenName) {
    loginScreen.hidden = screenName !== "login";
    storesScreen.hidden = screenName !== "stores";
    storeScreen.hidden = screenName !== "store";
}

// 10. Mostra o formulário adicional somente quando a pessoa marca "Sou dono".
ownerCheck.addEventListener("change", () => {
    const isOwner = ownerCheck.checked;
    ownerFields.hidden = !isOwner;
    storeNameInput.disabled = !isOwner;
    storeAddressInput.disabled = !isOwner;
    storeNameInput.required = isOwner;
    storeAddressInput.required = isOwner;
    roleHint.textContent = isOwner
        ? "Como dono, informe o nome e o endereço da sua loja para cadastrá-la."
        : "Sem marcar a opção de dono, você entra como cliente.";
    loginForm.querySelector('button[type="submit"]').textContent = isOwner
        ? "Continuar como dono"
        : "Continuar como cliente";
});

// 11. Cria ou recupera a loja do dono e abre a lista de lojas disponíveis.
loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(loginForm);
    const email = String(formData.get("email")).trim().toLowerCase();
    const isOwner = ownerCheck.checked;

    state.session = {
        email,
        role: isOwner ? "owner" : "customer"
    };

    if (isOwner) {
        const name = String(formData.get("storeName")).trim();
        const address = String(formData.get("storeAddress")).trim();
        const existingStore = state.stores.find((store) => (
            store.ownerEmail === email
            && store.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()
        ));

        if (existingStore) {
            existingStore.name = name;
            existingStore.address = address;
        } else {
            state.stores.push({
                id: crypto.randomUUID(),
                name,
                address,
                ownerEmail: email,
                demo: false,
                items: []
            });
        }

        saveStores();
    }

    accountLabel.textContent = email;
    accountArea.hidden = false;
    renderStoreList();
    showScreen("stores");
});

// 12. Cria cartões de lojas e limita a ação de construção ao dono correspondente.
function renderStoreList() {
    storeList.replaceChildren();

    if (state.stores.length === 0) {
        storeList.append(createElement("p", "empty-selection", "Ainda não há lojas cadastradas."));
        return;
    }

    state.stores.forEach((store) => {
        const card = createElement("article", "store-card");
        const title = createElement("h2", "", store.name);
        const address = createElement("p", "", store.address);
        const isMyStore = canBuild(store);
        const label = createElement("p", "store-owner-label", isMyStore
            ? "Sua loja"
            : "Disponível para clientes");
        const actions = createElement("div", "store-card-actions");

        const exploreButton = createElement("button", "secondary-button", "Explorar loja");
        exploreButton.type = "button";
        exploreButton.dataset.openStore = store.id;
        actions.append(exploreButton);

        if (isMyStore) {
            const buildButton = createElement("button", "primary-button", "Construir");
            buildButton.type = "button";
            buildButton.dataset.buildStore = store.id;
            actions.append(buildButton);
        }

        card.append(title, address, label, actions);
        storeList.append(card);
    });
}

// 13. Abre o mapa em modo de exploração ou, se autorizado, em modo de construção.
function openStore(storeId, shouldBuild) {
    const store = state.stores.find((availableStore) => availableStore.id === storeId);

    if (!store) {
        return;
    }

    if (shouldBuild && !canBuild(store)) {
        return;
    }

    state.currentStoreId = store.id;
    state.mode = shouldBuild ? "build" : "explore";
    state.selectedItemId = null;
    state.pendingType = null;
    state.movingItemId = null;
    state.selectedProductId = null;
    state.highlightedItemId = null;
    state.highlightedProductId = null;

    document.querySelector("#current-store-name").textContent = store.name;
    document.querySelector("#current-store-address").textContent = store.address;
    updateModeControls();
    renderMap();
    renderDetails();
    renderCatalog();
    showScreen("store");
}

// 14. Encaminha os botões do diretório para exploração ou construção da loja.
storeList.addEventListener("click", (event) => {
    const exploreButton = event.target.closest("[data-open-store]");
    const buildButton = event.target.closest("[data-build-store]");

    if (exploreButton) {
        openStore(exploreButton.dataset.openStore, false);
    } else if (buildButton) {
        openStore(buildButton.dataset.buildStore, true);
    }
});

// 15. Desenha células e itens do mapa na posição cadastrada pelo dono.
function renderMap() {
    mapElement.replaceChildren();
    const store = getCurrentStore();

    if (!store) {
        return;
    }

    for (let row = 0; row < MAP_ROWS; row += 1) {
        for (let column = 0; column < MAP_COLUMNS; column += 1) {
            const cell = createElement("div", "map-cell");
            cell.dataset.row = String(row);
            cell.dataset.column = String(column);

            const item = store.items.find((mapItem) => mapItem.row === row && mapItem.column === column);

            if (item) {
                cell.classList.add("is-occupied");
                const itemButton = createElement("button", `map-object type-${item.type}`);
                const typeDetails = getTypeDetails(item.type);
                itemButton.type = "button";
                itemButton.dataset.itemId = item.id;
                itemButton.setAttribute("aria-label", `${typeDetails.name}: ${item.name}`);
                itemButton.append(
                    createElement("span", "object-icon", typeDetails.icon),
                    createElement("span", "object-name", item.name)
                );

                if (item.id === state.selectedItemId) {
                    itemButton.classList.add("is-selected");
                }

                if (item.id === state.highlightedItemId) {
                    itemButton.classList.add("is-highlighted");
                }

                cell.append(itemButton);
            }

            mapElement.append(cell);
        }
    }
}

// 16. Apresenta produtos e ações de edição no painel do espaço selecionado.
function renderDetails() {
    const store = getCurrentStore();
    const item = store && store.items.find((mapItem) => mapItem.id === state.selectedItemId);
    detailsPanel.replaceChildren();

    if (!item) {
        detailsPanel.append(
            createElement("p", "empty-selection", "Selecione um espaço no mapa para ver seus detalhes.")
        );
        return;
    }

    const typeDetails = getTypeDetails(item.type);
    detailsPanel.append(
        createElement("p", "eyebrow", typeDetails.name.toUpperCase()),
        createElement("h2", "", item.name),
        createElement("p", "item-category", state.mode === "build"
            ? "Edite o nome e os produtos relacionados a este espaço."
            : "Veja os produtos associados a este espaço.")
    );

    if (state.mode === "build") {
        const nameForm = createElement("form", "name-editor");
        const nameLabel = createElement("label", "", "Nome do espaço");
        const nameInput = createElement("input");
        nameLabel.htmlFor = "item-name";
        nameInput.id = "item-name";
        nameInput.name = "itemName";
        nameInput.type = "text";
        nameInput.maxLength = 50;
        nameInput.required = true;
        nameInput.value = item.name;
        const saveNameButton = createElement("button", "save-name-button", "Salvar nome");
        saveNameButton.type = "submit";
        nameForm.append(nameLabel, nameInput, saveNameButton);

        const actions = createElement("div", "detail-actions");
        const moveButton = createElement("button", "secondary-button", "Mover no mapa");
        moveButton.type = "button";
        moveButton.dataset.moveItem = item.id;
        const deleteButton = createElement("button", "danger-button", "Excluir espaço");
        deleteButton.type = "button";
        deleteButton.dataset.deleteItem = item.id;
        actions.append(moveButton, deleteButton);
        detailsPanel.append(nameForm, actions);
    }

    if (item.type === "checkout") {
        detailsPanel.append(
            createElement("p", "product-empty", "Caixas não recebem produtos associados.")
        );
        return;
    }

    detailsPanel.append(createElement("h3", "", `Produtos neste espaço (${item.products.length})`));
    const productList = createElement("div", "product-list");

    if (item.products.length === 0) {
        productList.append(createElement("p", "product-empty", "Ainda não há produtos neste espaço."));
    } else {
        item.products.forEach((product) => {
            productList.append(createDetailProduct(product));
        });
    }

    detailsPanel.append(productList);

    if (state.mode === "build") {
        detailsPanel.append(createProductForm());
    }
}

// 17. Cria o cartão compacto que aparece dentro dos detalhes da estante ou freezer.
function createDetailProduct(product) {
    const card = createElement("article", "detail-product");
    const info = createElement("div", "detail-product-info");
    const stockText = Number(product.stock) === 0
        ? "Esgotado"
        : `${product.stock} em estoque`;
    info.append(
        createElement("strong", "", product.name),
        createElement("span", "", `R$ ${Number(product.price).toFixed(2).replace(".", ",")}`),
        createElement("span", Number(product.stock) === 0 ? "stock-status is-empty" : "stock-status", stockText)
    );
    card.append(info);

    if (state.mode === "build") {
        const removeButton = createElement("button", "remove-product-button", "Remover");
        removeButton.type = "button";
        removeButton.dataset.removeProduct = product.id;
        removeButton.setAttribute("aria-label", `Remover ${product.name}`);
        card.append(removeButton);
    }

    return card;
}

// 18. Monta os campos de produto exigidos ao cadastrar itens no mapa.
function createProductForm() {
    const form = createElement("form", "product-form");
    form.id = "product-form";
    const fields = [
        { label: "Nome do produto", name: "productName", type: "text", maxLength: 60 },
        { label: "Preço (R$)", name: "productPrice", type: "number", min: "0", step: "0.01" },
        { label: "Estoque", name: "productStock", type: "number", min: "0", step: "1" }
    ];

    fields.forEach((field) => {
        const wrapper = createElement("div", "form-field");
        const label = createElement("label", "", field.label);
        const input = createElement("input");
        input.id = field.name;
        input.name = field.name;
        input.type = field.type;
        input.required = true;

        if (field.type === "text") {
            input.maxLength = field.maxLength;
        } else {
            input.min = field.min;
            input.step = field.step;
        }

        label.htmlFor = field.name;
        wrapper.append(label, input);
        form.append(wrapper);
    });

    const addButton = createElement("button", "add-product-button", "Adicionar produto");
    addButton.type = "submit";
    form.append(addButton);
    return form;
}

// 19. Monta o catálogo da loja com estoque, preço e espaço onde cada item está.
function renderCatalog() {
    const store = getCurrentStore();
    productCatalog.replaceChildren();

    if (!store) {
        return;
    }

    const products = store.items.flatMap((item) => (
        item.type === "checkout"
            ? []
            : item.products.map((product) => ({ ...product, item }))
    ));

    if (products.length === 0) {
        productCatalog.append(
            createElement("p", "product-empty", "Esta loja ainda não cadastrou produtos nas estantes ou freezers.")
        );
        highlightProductButton.disabled = true;
        return;
    }

    products.forEach(({ item, ...product }) => {
        const card = createElement("button", "catalog-product");
        card.type = "button";
        card.dataset.productId = product.id;
        card.setAttribute("aria-pressed", String(product.id === state.selectedProductId));

        if (product.id === state.selectedProductId) {
            card.classList.add("is-selected");
        }

        const mark = createElement("span", "catalog-product-mark", product.name.trim().charAt(0) || "?");
        mark.setAttribute("aria-hidden", "true");
        const info = createElement("span", "catalog-product-info");
        const stockText = Number(product.stock) === 0
            ? "Esgotado"
            : `${product.stock} em estoque`;
        info.append(
            createElement("strong", "", product.name),
            createElement("span", "", `R$ ${Number(product.price).toFixed(2).replace(".", ",")}`),
            createElement("span", Number(product.stock) === 0 ? "stock-status is-empty" : "stock-status", stockText),
            createElement("span", "product-location", `Local: ${item.name}`)
        );
        card.append(mark, info);
        productCatalog.append(card);
    });

    updateHighlightButton();
}

// 20. Habilita o destaque somente depois de selecionar um produto do catálogo.
function findSelectedProduct() {
    const store = getCurrentStore();

    if (!store || !state.selectedProductId) {
        return null;
    }

    for (const item of store.items) {
        const product = item.products.find((entry) => entry.id === state.selectedProductId);
        if (product) {
            return { item, product };
        }
    }

    return null;
}

function updateHighlightButton() {
    const selection = findSelectedProduct();
    highlightProductButton.disabled = !selection;

    if (!selection) {
        highlightProductButton.textContent = "Destacar local no mapa";
        return;
    }

    const isHighlighted = state.highlightedProductId === selection.product.id;
    highlightProductButton.textContent = isHighlighted
        ? `Local destacado: ${selection.item.name}`
        : "Destacar local no mapa";
}

// 21. Atualiza as instruções, os botões e as permissões do modo de construção.
function updateModeControls() {
    const store = getCurrentStore();
    const isBuilding = state.mode === "build" && canBuild(store);
    builderToolbar.hidden = !isBuilding;
    modeToggle.hidden = !canBuild(store);
    modeToggle.setAttribute("aria-pressed", String(isBuilding));
    modeToggle.textContent = isBuilding ? "Sair da construção" : "Construir loja";
    document.body.classList.toggle("is-building", isBuilding);

    const activeAddButton = builderToolbar.querySelector(`[data-add-type="${state.pendingType}"]`);
    builderToolbar.querySelectorAll("[data-add-type]").forEach((button) => {
        button.classList.toggle("is-active", button === activeAddButton);
    });

    if (state.movingItemId) {
        placementStatus.textContent = "Clique em uma célula vazia para mover o espaço selecionado.";
        mapHelp.textContent = "Clique em uma célula vazia para confirmar a nova posição.";
    } else if (state.pendingType) {
        placementStatus.textContent = `Clique em uma célula vazia para adicionar: ${getTypeDetails(state.pendingType).name}.`;
        mapHelp.textContent = "O espaço será colocado na célula vazia escolhida.";
    } else if (isBuilding) {
        placementStatus.textContent = "Escolha um espaço para adicionar ou selecione um existente para editar.";
        mapHelp.textContent = "Escolha Estante, Freezer ou Caixa e clique em uma célula vazia.";
    } else {
        mapHelp.textContent = "Selecione uma estante, um freezer ou um caixa para ver os detalhes.";
    }
}

// 22. Alterna entre explorar a loja e editar o mapa, respeitando o perfil do dono.
modeToggle.addEventListener("click", () => {
    const store = getCurrentStore();

    if (!canBuild(store)) {
        return;
    }

    state.mode = state.mode === "build" ? "explore" : "build";
    state.pendingType = null;
    state.movingItemId = null;
    state.selectedItemId = null;
    updateModeControls();
    renderMap();
    renderDetails();
});

// 23. Marca qual tipo de espaço o dono deseja posicionar na planta.
builderToolbar.addEventListener("click", (event) => {
    const addButton = event.target.closest("[data-add-type]");
    const store = getCurrentStore();

    if (!addButton || !canBuild(store) || state.mode !== "build") {
        return;
    }

    state.pendingType = state.pendingType === addButton.dataset.addType
        ? null
        : addButton.dataset.addType;
    state.movingItemId = null;
    updateModeControls();
});

// 24. Seleciona espaços, posiciona novos itens ou move os que já existem.
mapElement.addEventListener("click", (event) => {
    const store = getCurrentStore();
    if (!store) {
        return;
    }

    const itemButton = event.target.closest("[data-item-id]");

    if (itemButton) {
        state.selectedItemId = itemButton.dataset.itemId;
        state.pendingType = null;
        updateModeControls();
        renderMap();
        renderDetails();
        return;
    }

    const cell = event.target.closest(".map-cell");
    if (!cell || state.mode !== "build" || !canBuild(store)) {
        return;
    }

    const row = Number(cell.dataset.row);
    const column = Number(cell.dataset.column);
    const occupied = store.items.some((item) => item.row === row && item.column === column);

    if (occupied) {
        return;
    }

    if (state.movingItemId) {
        const itemToMove = store.items.find((item) => item.id === state.movingItemId);
        if (itemToMove) {
            itemToMove.row = row;
            itemToMove.column = column;
        }
        state.movingItemId = null;
    } else if (state.pendingType) {
        const typeDetails = getTypeDetails(state.pendingType);
        const count = store.items.filter((item) => item.type === state.pendingType).length + 1;
        const newItem = {
            id: crypto.randomUUID(),
            type: state.pendingType,
            name: `${typeDetails.name} ${count}`,
            row,
            column,
            products: []
        };
        store.items.push(newItem);
        state.selectedItemId = newItem.id;
        state.pendingType = null;
    } else {
        return;
    }

    saveStores();
    updateModeControls();
    renderMap();
    renderDetails();
    renderCatalog();
});

// 25. Salva nomes e produtos, sempre conferindo que a sessão pode editar a loja.
detailsPanel.addEventListener("submit", (event) => {
    event.preventDefault();
    const store = getCurrentStore();
    const item = store && store.items.find((mapItem) => mapItem.id === state.selectedItemId);

    if (!item || state.mode !== "build" || !canBuild(store)) {
        return;
    }

    if (event.target.matches(".name-editor")) {
        const nameInput = event.target.elements.itemName;
        const name = nameInput.value.trim();

        if (!name) {
            nameInput.setCustomValidity("Digite um nome para este espaço.");
            nameInput.reportValidity();
            return;
        }

        item.name = name;
        saveStores();
        renderMap();
        renderDetails();
        renderCatalog();
        return;
    }

    if (event.target.matches("#product-form")) {
        const formData = new FormData(event.target);
        const name = String(formData.get("productName")).trim();
        const price = Number(formData.get("productPrice"));
        const stock = Number(formData.get("productStock"));

        if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
            event.target.reportValidity();
            return;
        }

        item.products.push({
            id: crypto.randomUUID(),
            name,
            price,
            stock
        });
        saveStores();
        renderDetails();
        renderCatalog();
    }
});

// 26. Gerencia a seleção, a movimentação e a remoção de espaços e produtos.
detailsPanel.addEventListener("click", (event) => {
    const store = getCurrentStore();

    if (!store || !canBuild(store) || state.mode !== "build") {
        return;
    }

    const moveButton = event.target.closest("[data-move-item]");
    if (moveButton) {
        state.movingItemId = moveButton.dataset.moveItem;
        state.pendingType = null;
        updateModeControls();
        return;
    }

    const deleteButton = event.target.closest("[data-delete-item]");
    if (deleteButton) {
        const item = store.items.find((mapItem) => mapItem.id === deleteButton.dataset.deleteItem);
        if (item && window.confirm(`Excluir "${item.name}" e seus produtos?`)) {
            store.items = store.items.filter((mapItem) => mapItem.id !== item.id);
            state.selectedItemId = null;
            state.highlightedItemId = null;
            state.highlightedProductId = null;
            saveStores();
            renderMap();
            renderDetails();
            renderCatalog();
        }
        return;
    }

    const removeProductButton = event.target.closest("[data-remove-product]");
    if (removeProductButton) {
        const item = store.items.find((mapItem) => mapItem.id === state.selectedItemId);
        if (item) {
            item.products = item.products.filter((product) => product.id !== removeProductButton.dataset.removeProduct);
            if (state.selectedProductId === removeProductButton.dataset.removeProduct) {
                state.selectedProductId = null;
                state.highlightedProductId = null;
                state.highlightedItemId = null;
            }
            saveStores();
            renderDetails();
            renderCatalog();
        }
    }
});

// 27. Seleciona um produto do catálogo para poder encontrar sua localização.
productCatalog.addEventListener("click", (event) => {
    const productButton = event.target.closest("[data-product-id]");

    if (!productButton) {
        return;
    }

    state.selectedProductId = productButton.dataset.productId;
    state.highlightedItemId = null;
    state.highlightedProductId = null;
    renderCatalog();
});

// 28. Destaca no mapa a estante ou o freezer associado ao produto escolhido.
highlightProductButton.addEventListener("click", () => {
    const selection = findSelectedProduct();

    if (!selection) {
        return;
    }

    state.highlightedItemId = selection.item.id;
    state.highlightedProductId = selection.product.id;
    renderMap();
    updateHighlightButton();

    const highlightedItem = Array.from(mapElement.querySelectorAll("[data-item-id]"))
        .find((element) => element.dataset.itemId === selection.item.id);

    if (highlightedItem) {
        highlightedItem.scrollIntoView({ behavior: "smooth", block: "center" });
    }
});

// 29. Retorna à lista de lojas sem encerrar a sessão atual.
document.querySelector("#back-to-stores").addEventListener("click", () => {
    state.currentStoreId = null;
    state.mode = "explore";
    state.selectedItemId = null;
    state.selectedProductId = null;
    state.highlightedItemId = null;
    state.highlightedProductId = null;
    showScreen("stores");
});

// 30. Encerra a sessão de demonstração e volta à tela inicial.
document.querySelector("#logout-button").addEventListener("click", () => {
    state.session = null;
    state.currentStoreId = null;
    state.mode = "explore";
    state.selectedItemId = null;
    state.selectedProductId = null;
    loginForm.reset();
    ownerFields.hidden = true;
    storeNameInput.disabled = true;
    storeAddressInput.disabled = true;
    storeNameInput.required = false;
    storeAddressInput.required = false;
    roleHint.textContent = "Sem marcar a opção de dono, você entra como cliente.";
    loginForm.querySelector('button[type="submit"]').textContent = "Continuar como cliente";
    accountArea.hidden = true;
    showScreen("login");
});

// 31. Inicializa o diretório e deixa a tela de entrada como primeira etapa.
if (state.stores.length > 0) {
    saveStores();
}
showScreen("login");
// Fim do código 3.
