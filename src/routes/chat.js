const express = require("express");
const { getConversations, getConversationDetail, createConversation, addMessage, uploadDocument, deleteConversation } =
  require("../controllers/chatController");
const auth = require("../middleware/authMiddleware");
const multer = require("multer");

const upload = multer({ dest: "src/uploads/" });

const router = express.Router();

router.use(auth); // all routes require login

router.get("/", getConversations);
router.get("/:id", getConversationDetail);
router.post("/", createConversation);
router.post("/:id/messages", addMessage);
router.post("/:id/documents", upload.single("file"), uploadDocument);
router.delete("/:id", deleteConversation);


module.exports = router;