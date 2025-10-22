const { Client, GatewayIntentBits, Partials, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
require('dotenv').config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel],
});

let ticketCounter = 1;
const tickets = new Map(); // channelId -> userId

client.on('ready', () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

// /panel command to create ticket buttons
client.on('messageCreate', async (message) => {
  if (message.content === '/panel' && message.member.permissions.has('Administrator')) {
    const embed = new EmbedBuilder()
      .setTitle('🎫 Open a Ticket')
      .setDescription('Click the button below to create a ticket!')
      .setColor('Green');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('open_ticket')
        .setLabel('Open Ticket')
        .setStyle(ButtonStyle.Primary)
    );

    message.channel.send({ embeds: [embed], components: [row] });
  }

  // Close ticket command
  if (message.channel.name.startsWith('ticket-') && message.content === '-close') {
    const ticketId = message.channel.id;
    const userId = tickets.get(ticketId);
    tickets.delete(ticketId);

    // Fetch last 100 messages
    const fetchedMessages = await message.channel.messages.fetch({ limit: 100 });
    const messages = fetchedMessages
      .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
      .map(msg => `[${msg.author.tag}]: ${msg.content}`)
      .join('\n');

    const logsChannel = message.guild.channels.cache.get(process.env.LOGS_CHANNEL_ID);
    if (logsChannel) {
      logsChannel.send(`📝 Ticket **${message.channel.name}** closed. Messages:\n\`\`\`\n${messages}\n\`\`\``);
    }

    // Delete ticket channel
    message.channel.delete().catch(console.log);
  }
});

// Handle button clicks
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;

  if (interaction.customId === 'open_ticket') {
    // Check if user already has a ticket
    if ([...tickets.values()].includes(interaction.user.id)) {
      return interaction.reply({ content: '❌ You already have a ticket!', ephemeral: true });
    }

    const guild = client.guilds.cache.get(process.env.GUILD_ID);
    const category = guild.channels.cache.get(process.env.CATEGORY_ID);

    const ticketNumber = ticketCounter++;
    const ticketName = `ticket-${ticketNumber}`;

    const ticketChannel = await guild.channels.create({
      name: ticketName,
      type: 0, // GUILD_TEXT
      parent: category,
      permissionOverwrites: [
        { id: guild.id, deny: ['ViewChannel'] },
        { id: interaction.user.id, allow: ['ViewChannel', 'SendMessages'] }
      ],
    });

    tickets.set(ticketChannel.id, interaction.user.id);

    ticketChannel.send(`${interaction.user} created a ticket! Staff will respond soon.`);

    interaction.reply({ content: `✅ Ticket created: ${ticketChannel}`, ephemeral: true });
  }
});

client.login(process.env.TOKEN);
