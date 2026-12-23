
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

import api from "../utils/api";
import { STATUS } from "../data/categories";

const ItemsContext = createContext(null);

// Normalize backend item response.
function normalizeItem(item) {
  return {
    ...item,
    id: String(item.id),
    ownerId: String(item.ownerId),
    type: String(item.type).toLowerCase(),
    status: String(item.status).toLowerCase(),
    image: item.image || "",
    contactPhone: item.contactPhone || "",
  };
}

// Prepare request body for Spring Boot.
function requestBody(data) {
  return {
    type: String(data.type).toUpperCase(),
    title: data.title?.trim(),
    category: data.category?.trim(),
    description: data.description?.trim(),
    location: data.location?.trim(),
    date: data.date ? String(data.date).slice(0, 10) : "",
    image: data.image || "",
  };
}

// Normalize backend message response.
function normalizeMessage(message, itemId) {
  return {
    ...message,
    id: String(message.id),
    itemId: String(message.itemId ?? itemId),
    fromUserId:
      message.fromUserId == null
        ? null
        : String(message.fromUserId),
    toUserId:
      message.toUserId == null
        ? null
        : String(message.toUserId),
  };
}

export function ItemsProvider({ children }) {
  const [items, setItems] = useState([]);
  const [messages, setMessages] = useState([]);
  const [ready, setReady] = useState(false);

  // LOAD ITEMS
  const loadItems = useCallback(async () => {
    const response = await api.get("/api/items", {
      params: {
        includeResolved: true,
        page: 0,
        size: 100,
        sort: "newest",
      },
    });
console.log("Backend items:", response.data.content);
console.log("Items count:", response.data.content?.length);
    setItems((response.data.content || []).map(normalizeItem));
  }, []);

  // INITIAL LOAD
  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const response = await api.get("/api/items", {
          params: {
            includeResolved: true,
            page: 0,
            size: 100,
            sort: "newest",
          },
        });

        if (active) {
          setItems((response.data.content || []).map(normalizeItem));
        }
      } catch (error) {
        console.error("Unable to load items:", error);
      } finally {
        if (active) {
          setReady(true);
        }
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, []);

  // CREATE ITEM
  const addItem = useCallback(async (data) => {
    const response = await api.post("/api/items", requestBody(data));
    const created = normalizeItem(response.data);

    setItems((current) => [
      created,
      ...current.filter((item) => item.id !== created.id),
    ]);

    return created;
  }, []);

  // UPDATE ITEM
  const updateItem = useCallback(async (id, updates) => {
    const response = await api.put(
      `/api/items/${encodeURIComponent(id)}`,
      requestBody({
        ...updates,
        type: updates.type,
        title: updates.title,
        category: updates.category,
        description: updates.description,
        location: updates.location,
        date: updates.date,
        image: updates.image,
      })
    );

    const updated = normalizeItem(response.data);

    setItems((current) =>
      current.map((item) =>
        item.id === updated.id ? updated : item
      )
    );

    return updated;
  }, []);

  // DELETE ITEM
  const deleteItem = useCallback(async (id) => {
    await api.delete(`/api/items/${encodeURIComponent(id)}`);

    setItems((current) =>
      current.filter((item) => item.id !== String(id))
    );

    setMessages((current) =>
      current.filter((message) => message.itemId !== String(id))
    );
  }, []);

  // CHANGE STATUS
  const changeStatus = useCallback(async (id, status) => {
    const response = await api.patch(
      `/api/items/${encodeURIComponent(id)}/status`,
      { status: String(status).toUpperCase() }
    );

    const updated = normalizeItem(response.data);

    setItems((current) =>
      current.map((item) =>
        item.id === updated.id ? updated : item
      )
    );

    return updated;
  }, []);

  const markResolved = useCallback(
    (id) => changeStatus(id, STATUS.RESOLVED),
    [changeStatus]
  );

  const reopenItem = useCallback(
    (id) => changeStatus(id, "open"),
    [changeStatus]
  );

  // FIND ITEM
  const getItem = useCallback(
    (id) => items.find((item) => item.id === String(id)) || null,
    [items]
  );

  // FIND USER'S ITEMS
  const itemsByOwner = useCallback(
    (ownerId) =>
      items.filter((item) => item.ownerId === String(ownerId)),
    [items]
  );

  // SEND MESSAGE: Spring Boot saves it in PostgreSQL.
  const addMessage = useCallback(async ({
    itemId,
    fromName,
    fromContact,
    text,
    recipientUserId = null,
  }) => {
    const response = await api.post(
      `/api/items/${encodeURIComponent(itemId)}/messages`,
      {
        fromName: fromName?.trim(),
        fromContact: fromContact?.trim(),
        text: text?.trim(),
        recipientUserId,
      }
    );

    const saved = normalizeMessage(response.data, itemId);

    setMessages((current) => [
      ...current.filter((message) => message.id !== saved.id),
      saved,
    ]);

    return saved;
  }, []);

  // FETCH OWNER'S INBOX: stable function reference.
  const fetchMessagesForItem = useCallback(async (itemId) => {
    const response = await api.get(
      `/api/items/${encodeURIComponent(itemId)}/messages`
    );

    const fetched = (response.data || []).map((message) =>
      normalizeMessage(message, itemId)
    );

    setMessages((current) => [
      ...current.filter(
        (message) => message.itemId !== String(itemId)
      ),
      ...fetched,
    ]);

    return fetched;
  }, []);

  // READ MESSAGES ALREADY IN MEMORY.
  const messagesForItem = useCallback(
    (itemId) =>
      messages
        .filter((message) => message.itemId === String(itemId))
        .sort(
          (a, b) =>
            new Date(a.createdAt) - new Date(b.createdAt)
        ),
    [messages]
  );

  return (
    <ItemsContext.Provider
      value={{
        items,
        messages,
        ready,
        loadItems,
        addItem,
        updateItem,
        deleteItem,
        markResolved,
        reopenItem,
        getItem,
        itemsByOwner,
        addMessage,
        fetchMessagesForItem,
        messagesForItem,
      }}
    >
      {children}
    </ItemsContext.Provider>
  );
}

export function useItems() {
  const context = useContext(ItemsContext);

  if (!context) {
    throw new Error("useItems must be used within ItemsProvider");
  }

  return context;
}
