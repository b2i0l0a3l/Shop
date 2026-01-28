const UI =  {
    productList : document.getElementById("list"), 
    basket : document.getElementById("basket"),
    clear : document.getElementById("clear"),
    checkout : document.getElementById("checkout"),
    productsCard : document.getElementById("products"),
    total :document.getElementById("total")
};

let basket =[];
let counter = 0;
let db = null; 


function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("shopDB", 2);
        request.onupgradeneeded = () => {
        const db = request.result;
        const store = db.createObjectStore("shop", {
            keyPath: "id" });
            store.createIndex("name", "name", { unique: false });
            store.createIndex("createdAt", "createdAt", { unique: false });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () =>
        reject(request.error || new Error("Failed to open IndexedDB"));
    });
};

function tx(storeName, mode = "readonly") {
    const transaction = db.transaction(storeName, mode);
    return transaction.objectStore(storeName);
}

function idbRequestToPromise(request) {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () =>
        reject(request.error || new Error("IndexedDB request failed"));
    });
}

async function readAllProducts() {
    const store = tx("shop", "readonly");
    const all = await idbRequestToPromise(store.getAll());
    all.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    console.log("all: ",all)
    return all;
    }

async function createProduct({id, name, price,quantity}) {
    const now = Date.now();
    const product = {
        id,
        name,
        price,
        quantity,
        createdAt: now,
        updatedAt: now,
    };
    const store = tx("shop", "readwrite");
    await idbRequestToPromise(store.add(product));
    return { ...product };
}
async function updateProduct(id, patch) {
    const store = tx("shop", "readwrite");
    const existing = await idbRequestToPromise(store.get(id));
    if (!existing) throw new Error("product not found");
    const updated = {
        ...existing,
        ...patch,
        updatedAt: Date.now(),
    };
    await idbRequestToPromise(store.put(updated));
    return updated;
}

async function deleteProduct(id) {
    const store = tx("shop", "readwrite");
    await idbRequestToPromise(store.delete(id));
}
async function clearAllProduct() {
    const store = tx("shop", "readwrite");
    await idbRequestToPromise(store.clear());
}


[...UI.productsCard.querySelectorAll(".card")].forEach(ele=>{
    ele.addEventListener("click",(e)=>{
        const btn = e.target.closest("button");
        const card = e.target.closest(".card");
        if(!btn ) return;

        const productName = card.querySelector("h3").textContent;
        const price = card.querySelector("#price").textContent;
        const id = card.dataset.id;
        const product = {
            id : Number(id),
            name : productName,
            price :Number(price.slice(1,price.length)),
        };
        handleAdd(product);
    })
})
UI.clear.addEventListener("click",async ()=>{
    const old = [...basket]
    basket =[];
    render();
    try{
        await clearAllProduct();
    }catch(e){
        basket =old;
        console.log(e);
    }
})

async function handleAdd(product){
    console.log(product.id)
    let idx  = basket.findIndex((p) => p.id === product.id);
    const old = [...basket];
    try{
        console.log("IDX ",idx)
        if(idx === -1){
            product.quantity = 1;
            basket.unshift(product);
            render();
            await createProduct({id:product.id,name:product.name,price:product.price,quantity:product.quantity});
        }
        else{
            basket[idx].quantity++;
            render();
            await updateProduct(product.id,basket[idx]);
        }
    }catch(e)
    {
        console.log(e);
        basket = old;
        render();
    }
}

async function handleDecrease(id){
    const idx  = basket.findIndex(p=> p.id === id);
    if(idx === -1)return;
    const old = basket[idx];
  
    try{
        if(basket[idx].quantity <= 1){
            basket = basket.filter(p=> p.id !== id);
            render();
            await deleteProduct(id);
            
        }else{
            basket[idx].quantity --;
            render();
            await updateProduct(id,basket[idx]);
        }
    }catch(e){
        console.log(e)
        basket[idx] = old;
        render();
    }
   
}


UI.productList.addEventListener("click",async (e)=>{
    const btn = e.target.closest("button");
    if(!btn) return;
    const card = e.target.closest(".card");
    if(!card) return;
    const id = Number(card.dataset.id);
    const type = btn.dataset.action;
    if(type === "decrease") handleDecrease(id);
    if(type === "increase") {
        const idx = basket.findIndex(p=>p.id === id);
    
        handleAdd(basket[idx]);
    }
});

function render(){
    UI.productList.textContent ="";
    UI.total.textContent = "$00.00";
    if(basket.length ===0) return;
    UI.total.textContent = `$${basket.reduce((sum,i) => sum +(i.price*i.quantity),0)}`;
    UI.productList.innerHTML = basket.map(ele =>
        `
        <div data-id="${ele.id}" class="product card">
            <div class="product-info">
                <h3>${ele.name}</h3>
                <span class="muted">${ele.price} x ${ele.quantity} = ${ele.price * ele.quantity}</span>

                <span id="remove">remove</span>
            </div>
            <div class="actions">
                <button data-action="increase" class="circle" type="button" >+</button>
                <span id="quantity">${ele.quantity}</span>
                <button data-action="decrease" class="circle" type="button" >-</button>
            </div>
        </div>
        `
    ).join("");
}


(async function boot(){
    try{
        db = await openDB();
        basket = await readAllProducts();
        render();
    }catch(e){
        console.error(e);
    }
})();