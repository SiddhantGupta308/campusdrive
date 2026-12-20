
let token = localStorage.getItem("token");
let tenantId = localStorage.getItem("tenantId");

const API = "";

async function apiRequest(url,options={}){
    const headers = {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`
    };

    const response = await fetch(API+url,{
        ...options,
        headers
    });

    const data = await response.json();

    if(!response.ok){
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}

async function login(){
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const message = document.getElementById("authMessage");

    try{
        const data = await apiRequest("/api/auth/login",{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({email,password})
        });

        token = data.token;
        localStorage.setItem("token",token);

        if(!data.memberships || data.memberships.length===0){
            throw new Error("No tenant membership found.");
        }

        tenantId = data.memberships[0].tenant._id;
        localStorage.setItem("tenantId",tenantId);

        document.getElementById("userName").textContent =
            data.user?.name || "User";

        showDashboard();
        loadFiles();
        loadUsage();

    }catch(error){
        message.textContent = error.message;
    }
}

function showDashboard(){
    document.getElementById("authSection").hidden = true;
    document.getElementById("dashboard").hidden = false;
    document.getElementById("activitySection").hidden = true;
    loadFiles();
    loadUsage();
}

function showFiles(){
    showDashboard();
    document.getElementById("fileList").scrollIntoView({
        behavior:"smooth"
    });
}

async function uploadFile(){
    console.log("Upload button clicked");
    const file = document.getElementById("fileInput").files[0];
    const message = document.getElementById("uploadMessage");

    if(!file){
        message.textContent = "Please select a file.";
        return;
    }

    const formData = new FormData();
    formData.append("file",file);

    try{
        const data = await apiRequest(`/api/files/${tenantId}`,{
            method:"POST",
            body:formData
        });

        message.textContent = data.message || "Upload successful!";
        document.getElementById("fileInput").value = "";

        loadFiles();
        loadUsage();

    }catch(error){
        message.textContent = error.message;
    }
}

async function loadFiles(){
    if(!token || !tenantId) return;

    try{
        const data = await apiRequest(`/api/files/${tenantId}`);
        const container = document.getElementById("fileList");

        container.innerHTML = "";

        if(!data.files || data.files.length===0){
            container.textContent = "No files uploaded yet.";
            return;
        }

        data.files.forEach(file=>{
            const item = document.createElement("div");
            item.className = "file-item";

            const name = document.createElement("strong");
            name.textContent = file.originalName;

            const actions = document.createElement("div");
            actions.className = "file-actions";

            const download = document.createElement("button");
            download.textContent = "Download";
            download.onclick = ()=>downloadFile(file._id);

            const share = document.createElement("button");
            share.textContent = "Share";
            share.onclick = ()=>shareFile(file._id);

            const remove = document.createElement("button");
            remove.textContent = "Delete";
            remove.className = "danger";
            remove.onclick = ()=>deleteFile(file._id);

            const versions = document.createElement("button");
versions.textContent = "Versions";
versions.onclick = ()=>showVersions(file._id);

actions.append(download,share,versions,remove);
            item.append(name,actions);
            container.appendChild(item);
        });

    }catch(error){
        document.getElementById("fileList").textContent = error.message;
    }
}

async function downloadFile(fileId){
    try{
        const data = await apiRequest(
            `/api/files/${tenantId}/${fileId}/download`
        );

        if(data.url){
            window.open(data.url,"_blank");
        }else{
            alert("Download link was not returned.");
        }
    }catch(error){
        alert(error.message);
    }
}

async function shareFile(fileId){
    try{
        const data = await apiRequest(
            `/api/files/${tenantId}/${fileId}/share`,
            {method:"POST"}
        );

        await navigator.clipboard.writeText(data.shareUrl);
        alert("Share link copied:\n"+data.shareUrl);

    }catch(error){
        alert(error.message);
    }
}

async function deleteFile(fileId){
    if(!confirm("Delete this file and all its versions?")) return;

    try{
        const data = await apiRequest(
            `/api/files/${tenantId}/${fileId}`,
            {method:"DELETE"}
        );

        alert(data.message);
        loadFiles();
        loadUsage();

    }catch(error){
        alert(error.message);
    }
}

async function loadUsage(){
    if(!token || !tenantId) return;

    try{
        const data = await apiRequest(
            `/api/tenants/${tenantId}/usage`
        );

        document.getElementById("storageUsed").textContent =
            (data.storageUsed/1048576).toFixed(2)+" MB";

        document.getElementById("storageRemaining").textContent =
            (data.remaining/1048576).toFixed(2)+" MB";

    }catch(error){
        console.error(error);
    }
}

async function showActivity(){
    document.getElementById("authSection").hidden = true;
    document.getElementById("dashboard").hidden = true;
    document.getElementById("activitySection").hidden = false;

    try{
        const data = await apiRequest(
            `/api/files/${tenantId}/activities`
        );

        const container = document.getElementById("activityList");
        container.innerHTML = "";

        data.activities.forEach(activity=>{
            const item = document.createElement("p");
            item.textContent =
                `${activity.action} — ${new Date(activity.createdAt).toLocaleString()}`;
            container.appendChild(item);
        });

    }catch(error){
        document.getElementById("activityList").textContent =
            error.message;
    }
}

function logout(){
    localStorage.removeItem("token");
    localStorage.removeItem("tenantId");
    token = null;
    tenantId = null;

    document.getElementById("dashboard").hidden = true;
    document.getElementById("activitySection").hidden = true;
    document.getElementById("authSection").hidden = false;
    document.getElementById("userName").textContent = "Guest";
}

if(token && tenantId){
    document.getElementById("authSection").hidden = true;
    document.getElementById("userName").textContent = "Welcome back";
    showDashboard();
}

async function showVersions(fileId){
    try{
        const data = await apiRequest(
            `/api/files/${tenantId}/${fileId}/versions`
        );

        const versions = data.versions || [];

        if(versions.length===0){
            alert("No version history found.");
            return;
        }

        const message = versions.map(v=>
            `Version ${v.version} ${v.isLatest?"(Current)":""}`
        ).join("\n");

        const selected = prompt(
            "Version History:\n"+message+
            "\n\nEnter the version number to restore:"
        );

        if(!selected) return;

        const version = versions.find(
            v=>v.version===Number(selected)
        );

        if(!version){
            alert("Invalid version number.");
            return;
        }

        if(version.isLatest){
            alert("This version is already active.");
            return;
        }

        if(!confirm(`Restore Version ${version.version}?`)) return;

        const result = await apiRequest(
            `/api/files/${tenantId}/${fileId}/restore/${version._id}`,
            {method:"POST"}
        );

        alert(result.message);
        loadFiles();
        loadUsage();

    }catch(error){
        alert(error.message);
    }
}
